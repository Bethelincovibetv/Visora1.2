import express from 'express';
import cors from 'cors';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Modality, LiveServerMessage, FunctionDeclaration, Type } from '@google/genai';
import { WebSocketServer, WebSocket } from 'ws';
import { 
  enqueueVideoJob, 
  getJob, 
  getAllJobs, 
  compileAndExportChatVideo,
  registerServerAsset,
  listServerAssets,
  getServerAsset,
  upsertServerProject,
  listServerProjects,
  getServerProject,
  CreateVideoParams,
  getGemini,
  generateContentResilient,
  CURATED_STOCK_VIDEOS,
  BGM_TRACKS
} from './services/serverVideoEngine';
import { PRESET_SFX_CATALOG } from './sfxLibrary';
import { SERVER_MUSIC_TRACKS, SERVER_VOICE_OPTIONS } from './services/serverCatalog';
import {
  getVixoraSelfRepo,
  getGitHubAuthStatus,
  setGitHubToken,
  clearGitHubToken,
  listGitHubRepos,
  createGitHubRepo,
  getGitHubRepoTree,
  getGitHubFileContent,
  commitFilesToGitHubRepo,
  buildWebsiteOrAppOnGitHub,
  modifyGitHubRepo,
  pushWorkspaceToGitHub,
  listWorkspaceFiles,
  readWorkspaceFile,
  runWorkspaceDiagnostics,
  selfDiagnoseAndUpdateVixora
} from './services/githubCodingService';
import {
  getVercelAuthStatus,
  listVercelProjects,
  listVercelDeployments,
  getVercelDeploymentStatus,
  deployFilesToVercel,
  deployWebsiteOrAppToVercel,
  deployGitHubRepoToVercel,
  deployVixoraWorkspaceToVercel
} from './services/vercelDeployService';
import { runAutonomousCodingAgentLoop } from './services/serverCodingAgent';
import {
  listMiniApps,
  getMiniAppById,
  saveMiniApp,
  updateMiniApp,
  deleteMiniApp,
  generateInAppMiniApp
} from './services/miniAppService';

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middlewares & CORS (Permissive for external websites and studio integrations)
  app.use(cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'apikey', 'X-Requested-With', 'X-Project-Id'],
  }));
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // In-memory synced users store for single-sign on between website and studio
  const syncedUsersStore = new Map<string, any>();

  // In-memory API keys store with initial seed keys
  const serverApiKeysStore = new Map<string, any>([
    [
      'vx_live_vixora_prod_89f3a928b7e411d9c02',
      {
        id: 'key_primary_default',
        name: 'Main Website & Remote Embed Key',
        apiKey: 'vx_live_vixora_prod_89f3a928b7e411d9c02',
        prefix: 'vx_live_vixora_...',
        createdAt: '2026-08-25T00:00:00.000Z',
        lastUsedAt: new Date().toISOString(),
        status: 'active',
        rateLimitPerMin: 120,
        permissions: ['videos:create', 'scripts:generate', 'audio:tts', 'assets:search', 'remote:embed'],
        usageCount: 28,
      }
    ]
  ]);

  // Global API Key & Authentication Tracking Middleware
  app.use((req, res, next) => {
    const authHeader = req.headers['authorization'] || '';
    const customApiKey = req.headers['x-api-key'] || req.headers['apikey'] || req.query['api_key'] || req.query['apiKey'] || '';
    let extractedKey = '';

    if (typeof customApiKey === 'string' && customApiKey.startsWith('vx_')) {
      extractedKey = customApiKey;
    } else if (typeof authHeader === 'string' && authHeader.startsWith('Bearer vx_')) {
      extractedKey = authHeader.replace('Bearer ', '').trim();
    }

    if (extractedKey && serverApiKeysStore.has(extractedKey)) {
      const record = serverApiKeysStore.get(extractedKey);
      record.lastUsedAt = new Date().toISOString();
      record.usageCount = (record.usageCount || 0) + 1;
      (req as any).apiKeyRecord = record;
    }

    next();
  });

  // ==========================================================================
  // SYSTEM HEALTH & CONFIGURATION ENDPOINTS
  // ==========================================================================

  app.get(['/api/health', '/api/public/v1/health'], (req, res) => {
    res.json({
      ok: true,
      service: 'Vixora Studio Universal Video & AI Engine',
      status: 'operational',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      capabilities: [
        'videos_creation',
        'script_generation',
        'voiceover_tts',
        'sfx_library',
        'music_library',
        'stock_media_search',
        'projects_cloud_sync',
        'unified_auth_sync'
      ]
    });
  });

  app.get('/api/public/v1/config', (req, res) => {
    res.json({
      ok: true,
      endpoints: {
        create_video: '/api/public/v1/videos/create',
        video_status: '/api/public/v1/videos/status',
        videos_list: '/api/public/v1/videos/list',
        generate_script: '/api/public/v1/scripts/generate',
        voiceover_tts: '/api/public/v1/audio/tts',
        available_voices: '/api/public/v1/audio/voices',
        sfx_catalog: '/api/public/v1/audio/sfx',
        music_catalog: '/api/public/v1/audio/music',
        stock_search: '/api/public/v1/assets/search',
        projects_list: '/api/public/v1/projects/list',
        projects_create: '/api/public/v1/projects/create',
        assets_create: '/api/public/v1/assets/create',
        auth_sync: '/api/public/v1/auth/sync',
        download_asset: '/api/public/v1/assets/download/:filename'
      },
      supported_aspect_ratios: ['vertical', 'square', 'horizontal'],
      supported_durations: ['15s', '30s', '60s'],
      voices: SERVER_VOICE_OPTIONS.map(v => ({ id: v.id, name: v.name, voiceName: v.voiceName, accent: v.accent, gender: v.gender }))
    });
  });

  // ==========================================================================
  // 1. VIDEO CREATION & RENDERING ENGINE ENDPOINTS
  // ==========================================================================

  /**
   * POST /api/public/v1/videos/create & POST /api/videos/create
   * Accepts: { project_id, script, topic, voice, aspect_ratio, duration, resolution, format }
   * Returns: { ok: true, job_id, status: "queued", message, estimated_seconds }
   */
  const handleVideoCreate = async (req: express.Request, res: express.Response) => {
    try {
      const { 
        project_id, 
        script, 
        topic, 
        voice, 
        aspect_ratio, 
        duration, 
        resolution, 
        format 
      } = req.body || {};

      if (!script && !topic) {
        return res.status(400).json({
          ok: false,
          error: 'Validation failed: Either "script" or "topic" must be provided in request body.',
        });
      }

      const params: CreateVideoParams = {
        project_id: project_id || `proj_${Date.now()}`,
        script: typeof script === 'string' ? script.trim() : undefined,
        topic: typeof topic === 'string' ? topic.trim() : undefined,
        voice: voice || 'Aoede',
        aspect_ratio: aspect_ratio === 'horizontal' ? 'horizontal' : aspect_ratio === 'square' ? 'square' : 'vertical',
        duration: duration || '30s',
        resolution: resolution || '1080p',
        format: format || 'mp4',
      };

      const job = enqueueVideoJob(params);

      return res.status(202).json({
        ok: true,
        job_id: job.job_id,
        project_id: job.project_id,
        status: job.status,
        progress: job.progress,
        current_step: job.current_step,
        created_at: job.created_at,
        links: {
          status: `/api/public/v1/videos/status?job_id=${job.job_id}`,
        },
        message: 'Server-side video creation job initiated successfully.',
      });
    } catch (err: any) {
      console.error('[API /videos/create Error]:', err);
      return res.status(500).json({
        ok: false,
        error: err?.message || 'Failed to initialize server-side video creation job',
      });
    }
  };

  app.post('/api/public/v1/videos/create', handleVideoCreate);
  app.post('/api/videos/create', handleVideoCreate);
  app.post('/videos/create', handleVideoCreate);

  /**
   * GET /api/public/v1/videos/status & GET /api/videos/status
   * Query param: ?job_id=...
   * Returns: { ok: true, job_id, status: "queued"|"processing"|"ready"|"failed", progress, current_step, asset_id, video_url, error, logs }
   */
  const handleVideoStatus = async (req: express.Request, res: express.Response) => {
    try {
      const jobId = (req.query.job_id as string) || (req.query.id as string) || (req.body?.job_id as string);
      
      if (!jobId) {
        return res.status(400).json({
          ok: false,
          error: 'Query parameter "job_id" is required (e.g. /api/public/v1/videos/status?job_id=job_123).',
        });
      }

      const job = getJob(jobId);

      if (!job) {
        return res.status(404).json({
          ok: false,
          error: `Job with ID "${jobId}" was not found or has expired.`,
        });
      }

      return res.json({
        ok: true,
        job_id: job.job_id,
        project_id: job.project_id,
        status: job.status,
        progress: job.progress,
        current_step: job.current_step,
        asset_id: job.asset_id || null,
        video_url: job.video_url || null,
        thumbnail_url: job.thumbnail_url || null,
        error: job.error || null,
        created_at: job.created_at,
        updated_at: job.updated_at,
        completed_at: job.completed_at || null,
        logs: job.logs,
      });
    } catch (err: any) {
      console.error('[API /videos/status Error]:', err);
      return res.status(500).json({
        ok: false,
        error: err?.message || 'Error retrieving video job status',
      });
    }
  };

  app.get('/api/public/v1/videos/status', handleVideoStatus);
  app.get('/api/videos/status', handleVideoStatus);
  app.get('/videos/status', handleVideoStatus);
  app.post('/api/public/v1/videos/status', handleVideoStatus);
  app.post('/api/videos/status', handleVideoStatus);
  app.post('/videos/status', handleVideoStatus);

  /**
   * GET /api/public/v1/videos/list
   * Returns list of recent server-generated video jobs
   */
  const handleVideosList = (req: express.Request, res: express.Response) => {
    const jobs = getAllJobs();
    res.json({
      ok: true,
      count: jobs.length,
      jobs: jobs.map(j => ({
        job_id: j.job_id,
        project_id: j.project_id,
        status: j.status,
        progress: j.progress,
        topic: j.topic,
        asset_id: j.asset_id,
        video_url: j.video_url,
        created_at: j.created_at,
      })),
    });
  };

  app.get('/api/public/v1/videos/list', handleVideosList);
  app.get('/api/videos/list', handleVideosList);
  app.get('/videos/list', handleVideosList);

  /**
   * POST /assets/create, POST /api/assets/create, POST /api/public/v1/assets/create
   */
  const handleAssetCreate = (req: express.Request, res: express.Response) => {
    try {
      const { id, project_id, name, type, url, format, duration, resolution, metadata } = req.body || {};
      const assetId = id || `asset_${Date.now()}`;
      
      const asset = registerServerAsset({
        id: assetId,
        project_id: project_id || `proj_${Date.now()}`,
        name: name || 'Video Asset',
        type: type || 'video',
        url: url || '',
        format: format || 'mp4',
        duration: duration || '30s',
        resolution: resolution || '1080p',
        metadata: metadata || {},
      });

      return res.status(201).json({
        ok: true,
        asset,
        data: asset,
        message: 'Asset registered successfully',
      });
    } catch (err: any) {
      console.error('[API /assets/create Error]:', err);
      return res.status(500).json({
        ok: false,
        error: err?.message || 'Failed to register asset',
      });
    }
  };

  app.post('/api/public/v1/assets/create', handleAssetCreate);
  app.post('/api/assets/create', handleAssetCreate);
  app.post('/assets/create', handleAssetCreate);

  /**
   * GET /projects/list, POST /projects/list, GET /api/projects/list
   * Supports ?include_assets=true and ?project_id=...
   */
  const handleProjectsList = (req: express.Request, res: express.Response) => {
    try {
      const includeAssets = req.query.include_assets === 'true' || req.body?.include_assets === true;
      const projectId = (req.query.project_id as string) || req.body?.project_id;

      if (projectId) {
        const project = getServerProject(projectId, includeAssets);
        return res.json({
          ok: true,
          projects: project ? [project] : [],
          data: project ? [project] : [],
        });
      }

      const projects = listServerProjects(includeAssets);
      return res.json({
        ok: true,
        count: projects.length,
        projects,
        data: projects,
      });
    } catch (err: any) {
      console.error('[API /projects/list Error]:', err);
      return res.status(500).json({
        ok: false,
        error: err?.message || 'Failed to fetch projects list',
      });
    }
  };

  app.get('/api/public/v1/projects/list', handleProjectsList);
  app.post('/api/public/v1/projects/list', handleProjectsList);
  app.get('/api/projects/list', handleProjectsList);
  app.post('/api/projects/list', handleProjectsList);
  app.get('/projects/list', handleProjectsList);
  app.post('/projects/list', handleProjectsList);

  /**
   * POST /projects/create
   */
  const handleProjectCreate = (req: express.Request, res: express.Response) => {
    try {
      const { id, title, topic, status, aspect_ratio, target_duration, script_text, voiceover_url, video_url } = req.body || {};
      const projId = id || `proj_${Date.now()}`;
      const project = upsertServerProject({
        id: projId,
        title: title || topic || 'New Project',
        topic,
        status: status || 'draft',
        aspect_ratio,
        target_duration,
        script_text,
        voiceover_url,
        video_url,
      });

      return res.status(201).json({
        ok: true,
        project,
        data: project,
        message: 'Project created successfully',
      });
    } catch (err: any) {
      return res.status(500).json({
        ok: false,
        error: err?.message || 'Failed to create project',
      });
    }
  };

  app.post('/api/public/v1/projects/create', handleProjectCreate);
  app.post('/api/projects/create', handleProjectCreate);
  app.post('/projects/create', handleProjectCreate);

  /**
   * GET /api/public/v1/assets/download/:filename
   * Streams or downloads the generated MP4 video file
   */
  const handleAssetDownload = (req: express.Request, res: express.Response) => {
    const rawFilename = req.params.filename;
    const filename = Array.isArray(rawFilename) ? rawFilename[0] : (rawFilename || '');
    const sanitizedFilename = path.basename(filename);
    const assetPath = path.join('/tmp', 'vixora_assets', sanitizedFilename);
    const forceAttachment = req.query.download === '1' || req.query.download === 'true';

    if (fs.existsSync(assetPath)) {
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader(
        'Content-Disposition',
        `${forceAttachment ? 'attachment' : 'inline'}; filename="${sanitizedFilename}"`
      );
      return res.sendFile(assetPath);
    }

    return res.status(404).json({
      ok: false,
      error: `Asset file "${sanitizedFilename}" not found on server.`,
    });
  };

  app.get('/api/public/v1/assets/download/:filename', handleAssetDownload);
  app.get('/api/assets/download/:filename', handleAssetDownload);
  app.get('/assets/download/:filename', handleAssetDownload);

  app.post('/api/videos/compile-export', async (req, res) => {
    try {
      const { topic, script, aspect_ratio, duration, resolution, scenes, voiceoverDataUrl, voice } = req.body || {};
      if (!topic && !script) {
        return res.status(400).json({ ok: false, error: 'Either "topic" or "script" is required.' });
      }
      const result = await compileAndExportChatVideo({
        topic: String(topic || 'Vixora Video'),
        script: String(script || topic || ''),
        aspect_ratio: aspect_ratio === 'horizontal' ? 'horizontal' : aspect_ratio === 'square' ? 'square' : 'vertical',
        duration: duration || '30s',
        resolution: resolution === '1080p' ? '1080p' : '720p',
        scenes: Array.isArray(scenes) ? scenes : [],
        voiceoverDataUrl: typeof voiceoverDataUrl === 'string' ? voiceoverDataUrl : undefined,
        voice: typeof voice === 'string' ? voice : undefined,
      });
      res.json({ ok: true, result });
    } catch (err: any) {
      console.error('[API /videos/compile-export Error]:', err);
      res.status(500).json({ ok: false, error: err?.message || 'Video compile & export failed.' });
    }
  });

  app.get('/api/media/pexels', async (req, res) => {
    try {
      const query = String(req.query.query || '').trim();
      if (!query) {
        return res.status(400).json({ ok: false, error: 'Query parameter "query" is required.' });
      }
      const mediaType = String(req.query.type || 'photo').toLowerCase() === 'video' ? 'video' : 'photo';
      const perPage = Math.min(20, Math.max(1, Number(req.query.per_page) || 8));
      const orientation = req.query.orientation ? `&orientation=${encodeURIComponent(String(req.query.orientation))}` : '';
      const pexelsKey =
        process.env.PEXELS_API_KEY || 'wFE0bEysdabca67O2GKWXtE92HWh5XHBtcBmw14VaGcBfkB39q69mxb5';

      const endpoint =
        mediaType === 'video'
          ? `https://api.pexels.com/videos/search?query=${encodeURIComponent(query)}&per_page=${perPage}${orientation}`
          : `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=${perPage}${orientation}`;

      const pexelsRes = await fetch(endpoint, {
        headers: { Authorization: pexelsKey }
      });
      const data = await pexelsRes.json();
      if (!pexelsRes.ok) {
        return res.status(pexelsRes.status).json({ ok: false, error: data?.error || 'Pexels API request failed.' });
      }
      res.json({ ok: true, type: mediaType, query, ...data });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || 'Failed to query Pexels media API.' });
    }
  });

  // ==========================================================================
  // 2. AI SCRIPT & SCENE BEATS GENERATION ENDPOINT
  // ==========================================================================

  const handleScriptGenerate = async (req: express.Request, res: express.Response) => {
    try {
      const { topic, duration = '30s', niche = 'general', tone = 'engaging', style = 'viral_short' } = req.body || {};

      if (!topic) {
        return res.status(400).json({
          ok: false,
          error: 'Field "topic" is required to generate script (e.g. { "topic": "3 Rules for Instant Clarity" })'
        });
      }

      const ai = getGemini();
      const prompt = `You are a world-class viral video copywriter and content strategist. 
Write a high-retention script for a ${duration} video on the topic: "${topic}".
Niche: ${niche}. Tone: ${tone}. Style: ${style}.

Return JSON in this EXACT schema:
{
  "title": "Short Catchy Video Title",
  "hook": "The first 3-second scroll-stopping sentence",
  "full_script": "The complete spoken script text (3-5 punchy sentences, ~50-90 words)",
  "beats": [
    {
      "index": 1,
      "text": "Beat sentence text",
      "visual_search_query": "specific keyword search for stock video",
      "sfx_cue": "whoosh" | "pop" | "sparkle" | "sub_drop" | "shutter",
      "suggested_duration": 4
    }
  ],
  "suggested_music_mood": "motivational" | "dramatic" | "calm" | "upbeat" | "corporate" | "tech",
  "target_duration_seconds": ${duration === '15s' ? 15 : duration === '60s' ? 60 : 30}
}`;

      const response = await generateContentResilient({
        model: 'gemini-3.1-flash-lite',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        }
      });

      const responseText = response.text || '{}';
      let parsed = {};
      try {
        parsed = JSON.parse(responseText);
      } catch {
        parsed = {
          title: topic,
          hook: `Stop scrolling if you want to understand ${topic}.`,
          full_script: `Here is the most important principle behind ${topic}. Master this one fundamental insight and everything else becomes effortless.`,
          beats: [
            { index: 1, text: `Stop scrolling if you want to understand ${topic}.`, visual_search_query: `${topic} intro`, sfx_cue: 'whoosh', suggested_duration: 5 }
          ],
          suggested_music_mood: 'motivational',
          target_duration_seconds: 30
        };
      }

      return res.json({
        ok: true,
        data: parsed,
        script: (parsed as any).full_script || (parsed as any).hook,
        beats: (parsed as any).beats || [],
        title: (parsed as any).title || topic,
        suggested_music_mood: (parsed as any).suggested_music_mood || 'motivational'
      });
    } catch (err: any) {
      console.error('[API /scripts/generate Error]:', err);
      return res.status(500).json({
        ok: false,
        error: err?.message || 'Failed to generate script via Gemini AI'
      });
    }
  };

  app.post('/api/public/v1/scripts/generate', handleScriptGenerate);
  app.post('/api/scripts/generate', handleScriptGenerate);
  app.post('/scripts/generate', handleScriptGenerate);

  // ==========================================================================
  // 3. GOOGLE AI VOICEOVER (GEMINI TTS) - FLAGSHIP GOOGLE KORE VOICE
  // ==========================================================================

  function pcmToWavBuffer(pcmBase64: string, sampleRate = 24000, numChannels = 1): Buffer {
    const pcmBuffer = Buffer.from(pcmBase64, 'base64');
    const wavHeader = Buffer.alloc(44);
    const totalDataLen = pcmBuffer.length;
    const totalFileLen = totalDataLen + 36;
    const byteRate = sampleRate * numChannels * 2;
    const blockAlign = numChannels * 2;

    wavHeader.write('RIFF', 0);
    wavHeader.writeUInt32LE(totalFileLen, 4);
    wavHeader.write('WAVE', 8);
    wavHeader.write('fmt ', 12);
    wavHeader.writeUInt32LE(16, 16);
    wavHeader.writeUInt16LE(1, 20);
    wavHeader.writeUInt16LE(numChannels, 22);
    wavHeader.writeUInt32LE(sampleRate, 24);
    wavHeader.writeUInt32LE(byteRate, 28);
    wavHeader.writeUInt16LE(blockAlign, 32);
    wavHeader.writeUInt16LE(16, 34);
    wavHeader.write('data', 36);
    wavHeader.writeUInt32LE(totalDataLen, 40);

    return Buffer.concat([wavHeader, pcmBuffer]);
  }

  function resolveGoogleVoiceName(voice?: string): string {
    if (!voice) return 'Kore';
    const v = voice.toLowerCase();
    if (v.includes('ngozi') || v.includes('chidinma') || v.includes('kore') || v.includes('vixora') || v.includes('nigeria')) return 'Kore';
    if (v.includes('aoede')) return 'Aoede';
    if (v.includes('puck')) return 'Puck';
    if (v.includes('charon')) return 'Charon';
    if (v.includes('fenrir')) return 'Fenrir';
    if (v.includes('zephyr')) return 'Zephyr';
    return 'Kore';
  }

  const handleAudioTTS = async (req: express.Request, res: express.Response) => {
    try {
      const { text, voice = 'Kore', speed = 1.0, format = 'mp3', apiKey, speechStyle } = req.body || {};

      if (!text) {
        return res.status(400).json({
          ok: false,
          error: 'Field "text" is required for voiceover synthesis'
        });
      }

      const isInvalidKey = (k?: string) => {
        if (!k) return true;
        const clean = k.trim();
        return (
          !clean ||
          clean === 'undefined' ||
          clean === 'null' ||
          clean === 'your_gemini_api_key_here' ||
          clean.includes('AIzaSyAd6JjVFP5LYmtiSUXLH-HZGIPlHcseohA') ||
          clean.includes('AIzaSyAeCyBC9daZbvXNRtfLjxBWwpF3MwXJggk') ||
          clean.includes('AIzaSyCBO1PRv5h9aQAB3rWb') ||
          clean.startsWith('AIzaSy...') ||
          clean === 'AIzaSy...'
        );
      };

      const googleVoiceName = resolveGoogleVoiceName(voice);
      const effectiveKey = (!isInvalidKey(apiKey) ? apiKey : '') || process.env.GEMINI_API_KEY || process.env.API_KEY || '';
      
      let audioBuffer: Buffer | null = null;
      let rawBase64 = '';
      let pcmByteLength = 0;
      let ttsErrorDetail = !effectiveKey ? 'GEMINI_API_KEY is not configured on the server.' : '';
      let ttsErrorCode: 'QUOTA_EXCEEDED' | 'KEY_ERROR' | 'UNAVAILABLE' | '' = !effectiveKey ? 'KEY_ERROR' : '';

      if (effectiveKey) {
        const aiBeta = new GoogleGenAI({
          apiKey: effectiveKey,
          apiVersion: 'v1beta',
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
        });

        const voiceSpeechConfig = {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: googleVoiceName
              }
            }
          }
        };

        const basicAudioConfig = {
          responseModalities: [Modality.AUDIO]
        };

        const cleanSpokenText = String(text).trim();
        const modelAttempts: Array<{ model: string; config: any }> = [
          { model: 'gemini-3.8-flash-lite-tts', config: voiceSpeechConfig },
          { model: 'gemini-3.8-flash-tts', config: voiceSpeechConfig },
          { model: 'gemini-3.8-flash-lite-tts', config: basicAudioConfig }
        ];

        let sawQuota = false;
        let sawKeyIssue = false;
        let lastCleanErr = '';

        for (const attempt of modelAttempts) {
          try {
            const speechRes = await aiBeta.models.generateContent({
              model: attempt.model,
              contents: [{ role: 'user', parts: [{ text: cleanSpokenText }] }],
              config: attempt.config
            });

            const inlineData = speechRes.candidates?.[0]?.content?.parts?.[0]?.inlineData;
            if (inlineData?.data) {
              rawBase64 = inlineData.data;
              const rawBytes = Buffer.from(rawBase64, 'base64');
              // Gemini 3.8 unary TTS returns a complete RIFF/WAV buffer or raw 24kHz PCM depending on endpoint/sdk
              if (rawBytes.length >= 44 && rawBytes.subarray(0, 4).toString('ascii') === 'RIFF') {
                audioBuffer = rawBytes;
                pcmByteLength = Math.max(0, rawBytes.length - 44);
              } else {
                pcmByteLength = rawBytes.length;
                audioBuffer = pcmToWavBuffer(rawBase64, 24000, 1);
              }
              ttsErrorDetail = '';
              ttsErrorCode = '';
              break;
            }
          } catch (genaiErr: any) {
            const msg = String(genaiErr?.message || genaiErr || 'Gemini TTS error');
            if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || /quota/i.test(msg)) {
              sawQuota = true;
              break; // Don't spam additional quota requests once daily/minute quota is exhausted
            }
            if (msg.includes('403') || msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
              sawKeyIssue = true;
              lastCleanErr = 'Gemini API key permission error or invalid key. Check Settings > Secrets.';
              break;
            }
            // If speechConfig caused an INVALID_ARGUMENT on a specific proxy/model, loop continues to basicAudioConfig cleanly
            if (msg.includes('INVALID_ARGUMENT') && msg.includes('speechConfig')) {
              continue;
            }
            lastCleanErr = `${attempt.model} unavailable right now.`;
          }
        }

        if (!audioBuffer) {
          if (sawQuota) {
            ttsErrorCode = 'QUOTA_EXCEEDED';
            ttsErrorDetail =
              'Gemini TTS quota reached (429). Use Browser Voice Preview or upload WAV/MP3 audio clips per scene.';
          } else if (sawKeyIssue) {
            ttsErrorCode = 'KEY_ERROR';
            ttsErrorDetail = lastCleanErr;
          } else {
            ttsErrorCode = 'UNAVAILABLE';
            ttsErrorDetail = lastCleanErr || 'Gemini TTS did not return audio data.';
          }
          console.warn('[Google AI Voice synthesis notice]:', ttsErrorCode, ttsErrorDetail);
        }
      }

      const wordCount = String(text).split(/\s+/).length;
      const estimatedDurationSec = Math.max(3, Math.round((wordCount / 140) * 60 / speed));

      if (audioBuffer) {
        const base64Audio = audioBuffer.toString('base64');
        const measuredWavDurationSec = pcmByteLength > 0 ? Number((pcmByteLength / (24000 * 2)).toFixed(3)) : estimatedDurationSec;

        // If client accepts binary stream directly
        if (req.headers.accept?.includes('audio/')) {
          res.setHeader('Content-Type', 'audio/wav');
          res.setHeader('Content-Length', audioBuffer.length);
          return res.send(audioBuffer);
        }

        return res.json({
          ok: true,
          provider: 'google.gemini',
          model: 'gemini-3.8-flash-lite-tts',
          voice: googleVoiceName,
          text,
          speed,
          duration_seconds: measuredWavDurationSec,
          estimated_duration_seconds: estimatedDurationSec,
          audio_format: 'wav',
          audio_base64: base64Audio,
          status: 'ready',
          message: `Google AI Voice (${googleVoiceName}) synthesized successfully`,
          audio_stream_url: `data:audio/wav;base64,${base64Audio}`
        });
      }

      // If quota or transient issue occurred, return clean structured fallback without raw JSON dumps
      return res.json({
        ok: true,
        provider: 'google.gemini',
        voice: googleVoiceName,
        text,
        speed,
        estimated_duration_seconds: estimatedDurationSec,
        audio_format: 'browser-speech',
        status: 'ready',
        tts_error_code: ttsErrorCode || 'UNAVAILABLE',
        tts_error: ttsErrorDetail || 'Gemini TTS unavailable; use Browser Voice Preview or upload WAV/MP3 clips.',
        message: `Google AI Voice (${googleVoiceName}) prepared for playback`,
        audio_stream_url: ''
      });
    } catch (err: any) {
      console.error('[Audio TTS General Error]:', err);
      return res.status(500).json({
        ok: false,
        error: err?.message || 'Voiceover synthesis failed'
      });
    }
  };

  app.post('/api/public/v1/audio/tts', handleAudioTTS);
  app.post('/api/audio/tts', handleAudioTTS);
  app.post('/audio/tts', handleAudioTTS);

  // ==========================================================================
  // UNIVERSAL SERVER-SIDE GEMINI API GENERATION PROXY ENDPOINT
  // ==========================================================================
  const handleGeminiGenerate = async (req: express.Request, res: express.Response) => {
    try {
      const { model = 'gemini-3.1-flash-lite', contents, config } = req.body || {};
      if (!contents) {
        return res.status(400).json({ ok: false, error: 'Field "contents" is required for Gemini generation' });
      }
      const response = await generateContentResilient({
        model,
        contents,
        config
      });
      return res.json({
        ok: true,
        text: response.text || '',
        candidates: response.candidates || []
      });
    } catch (err: any) {
      const rawMsg = String(err?.message || 'Server-side Gemini generation failed');
      const isQuota = rawMsg.includes('429') || rawMsg.includes('RESOURCE_EXHAUSTED') || rawMsg.includes('quota');
      const isBusy = rawMsg.includes('503') || rawMsg.includes('UNAVAILABLE') || rawMsg.includes('high demand');
      const isBadRequest = rawMsg.includes('400') || rawMsg.includes('INVALID_ARGUMENT');
      const isForbidden = rawMsg.includes('403') || rawMsg.includes('PERMISSION_DENIED');
      const statusCode = isQuota ? 429 : isBusy ? 503 : isBadRequest ? 400 : isForbidden ? 403 : 500;
      const friendlyMsg = isQuota
        ? 'Gemini daily free-tier quota was reached for this model. Please retry shortly or upgrade your Gemini API plan.'
        : isBusy
        ? 'Gemini models are temporarily experiencing high demand. Please retry in a few seconds.'
        : rawMsg;

      console.warn('[API /gemini/generate Notice]:', statusCode, friendlyMsg);
      return res.status(statusCode).json({
        ok: false,
        code: statusCode,
        error: friendlyMsg
      });
    }
  };

  app.post('/api/gemini/generate', handleGeminiGenerate);
  app.post('/api/public/v1/gemini/generate', handleGeminiGenerate);
  app.post('/gemini/generate', handleGeminiGenerate);

  app.post('/api/fish-audio/tts', handleAudioTTS);
  app.post('/api/public/v1/audio/tts', handleAudioTTS);
  app.post('/api/audio/tts', handleAudioTTS);
  app.post('/api/tts', handleAudioTTS);
  app.post('/audio/tts', handleAudioTTS);

  app.get(['/api/public/v1/audio/voices', '/api/audio/voices', '/audio/voices'], (req, res) => {
    res.json({
      ok: true,
      count: SERVER_VOICE_OPTIONS.length,
      voices: SERVER_VOICE_OPTIONS.map(v => ({
        id: v.id,
        name: v.name,
        voiceName: v.voiceName,
        accent: v.accent,
        gender: v.gender,
        description: v.description,
        sampleText: v.sampleText,
        badge: v.badge || null,
        isVixoraVoice: !!v.isVixoraVoice
      }))
    });
  });

  // ==========================================================================
  // 4. SOUND EFFECTS & MUSIC CATALOG ENDPOINTS
  // ==========================================================================

  app.get(['/api/public/v1/audio/sfx', '/api/audio/sfx', '/audio/sfx'], (req, res) => {
    const category = req.query.category as string;
    let items = PRESET_SFX_CATALOG;
    if (category) {
      items = items.filter(i => i.category === category);
    }
    res.json({
      ok: true,
      count: items.length,
      sfx: items.map(s => ({
        id: s.id,
        name: s.name,
        category: s.category,
        description: s.description,
        type: s.type,
        synthType: s.synthType || null
      }))
    });
  });

  app.get(['/api/public/v1/audio/music', '/api/audio/music', '/audio/music'], (req, res) => {
    const mood = req.query.mood as string;
    let tracks = SERVER_MUSIC_TRACKS;
    if (mood) {
      tracks = tracks.filter(t => t.mood === mood);
    }
    res.json({
      ok: true,
      count: tracks.length,
      tracks: tracks.map(t => ({
        id: t.id,
        name: t.name,
        mood: t.mood,
        description: t.description,
        stream_url: t.url
      }))
    });
  });

  // ==========================================================================
  // 5. STOCK ASSET & MEDIA SEARCH ENDPOINT
  // ==========================================================================

  const handleAssetSearch = (req: express.Request, res: express.Response) => {
    const query = ((req.query.query || req.body?.query || 'nature') as string).toLowerCase();
    const orientation = (req.query.orientation || req.body?.orientation || 'vertical') as string;

    const results = CURATED_STOCK_VIDEOS.map((url, idx) => ({
      id: `stock_${idx + 1}`,
      title: `${query.charAt(0).toUpperCase() + query.slice(1)} Video Clip ${idx + 1}`,
      media_type: 'video',
      preview_url: url,
      download_url: url,
      orientation,
      aspect_ratio: orientation === 'horizontal' ? '16:9' : orientation === 'square' ? '1:1' : '9:16',
      duration: 15
    }));

    res.json({
      ok: true,
      query,
      count: results.length,
      results
    });
  };

  app.get(['/api/public/v1/assets/search', '/api/assets/search', '/assets/search'], handleAssetSearch);
  app.post(['/api/public/v1/assets/search', '/api/assets/search', '/assets/search'], handleAssetSearch);

  // ==========================================================================
  // 6. UNIFIED AUTH & SINGLE SIGN-ON SYNCHRONIZATION ENDPOINT
  // ==========================================================================

  const handleAuthSync = (req: express.Request, res: express.Response) => {
    try {
      const { user_id, email, full_name, access_token, metadata } = req.body || {};

      if (!email && !user_id) {
        return res.status(400).json({
          ok: false,
          error: 'Either "email" or "user_id" is required for authentication sync'
        });
      }

      const syncKey = user_id || email;
      const userProfile = {
        user_id: user_id || `usr_${Date.now()}`,
        email: email || '',
        full_name: full_name || (email ? email.split('@')[0] : 'Creator'),
        session_token: access_token || `vix_tok_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
        synced_at: new Date().toISOString(),
        metadata: metadata || {},
        role: 'authenticated_creator',
      };

      syncedUsersStore.set(syncKey, userProfile);

      return res.json({
        ok: true,
        user: userProfile,
        authenticated: true,
        session_token: userProfile.session_token,
        message: 'User session synchronized with Vixora Studio cloud database successfully.'
      });
    } catch (err: any) {
      return res.status(500).json({
        ok: false,
        error: err?.message || 'Failed to sync authentication session'
      });
    }
  };

  app.post(['/api/public/v1/auth/sync', '/api/auth/sync', '/auth/sync'], handleAuthSync);

  // ==========================================================================
  // 7. API KEY GENERATION & REMOTE ACCESS MANAGEMENT ENDPOINTS
  // ==========================================================================

  app.get(['/api/public/v1/keys/list', '/api/keys/list'], (req, res) => {
    const keys = Array.from(serverApiKeysStore.values());
    res.json({
      ok: true,
      count: keys.length,
      keys: keys.map(k => ({
        id: k.id,
        name: k.name,
        apiKey: k.apiKey,
        prefix: k.prefix,
        createdAt: k.createdAt,
        lastUsedAt: k.lastUsedAt,
        status: k.status,
        rateLimitPerMin: k.rateLimitPerMin,
        permissions: k.permissions,
        usageCount: k.usageCount || 0
      }))
    });
  });

  app.post(['/api/public/v1/keys/generate', '/api/keys/generate'], (req, res) => {
    try {
      const { name, permissions, rate_limit } = req.body || {};
      const timestamp = Date.now().toString(36);
      const rand1 = Math.random().toString(36).substring(2, 10);
      const rand2 = Math.random().toString(36).substring(2, 10);
      const newApiKey = `vx_live_${timestamp}_${rand1}${rand2}`;

      const keyRecord = {
        id: `key_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        name: (name && typeof name === 'string' && name.trim()) || 'Production Website API Key',
        apiKey: newApiKey,
        prefix: newApiKey.substring(0, 15) + '...',
        createdAt: new Date().toISOString(),
        lastUsedAt: null,
        status: 'active',
        rateLimitPerMin: Number(rate_limit) || 120,
        permissions: Array.isArray(permissions) ? permissions : ['videos:create', 'scripts:generate', 'audio:tts', 'assets:search', 'remote:embed'],
        usageCount: 0
      };

      serverApiKeysStore.set(newApiKey, keyRecord);

      return res.json({
        ok: true,
        message: 'API Key generated successfully',
        key: keyRecord
      });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || 'Failed to generate API Key' });
    }
  });

  app.post(['/api/public/v1/keys/revoke', '/api/keys/revoke'], (req, res) => {
    const { apiKey, id } = req.body || {};
    let found = false;

    for (const [k, record] of serverApiKeysStore.entries()) {
      if (record.id === id || record.apiKey === apiKey) {
        record.status = 'revoked';
        found = true;
      }
    }

    if (found) {
      res.json({ ok: true, message: 'API key revoked successfully' });
    } else {
      res.status(404).json({ ok: false, error: 'API key not found' });
    }
  });

  app.get(['/api/public/v1/keys/verify', '/api/keys/verify'], (req, res) => {
    const customApiKey = (req.headers['x-api-key'] || req.headers['apikey'] || req.query['api_key'] || req.query['apiKey'] || '') as string;
    if (customApiKey && serverApiKeysStore.has(customApiKey)) {
      const record = serverApiKeysStore.get(customApiKey);
      if (record.status === 'active') {
        return res.json({ ok: true, valid: true, key: record });
      }
      return res.status(403).json({ ok: false, valid: false, error: 'API key is revoked' });
    }
    // Also allow fallback public key for remote widgets
    return res.json({
      ok: true,
      valid: true,
      mode: 'public_permissive',
      message: 'Zero-friction access enabled for remote widgets and embedded creators.'
    });
  });

  // ==========================================================================
  // 8. UNIVERSAL EMBED JAVASCRIPT SDK (FOR ZERO-LOGIN REMOTE WEBSITES)
  // ==========================================================================

  app.get('/embed.js', (req, res) => {
    res.setHeader('Content-Type', 'application/javascript');
    const embedJsCode = `
/**
 * Vixora AI Studio Remote Embed SDK
 * Enables 1-click zero-login embedded Video Creator and AI Assistant widgets on any website.
 */
(function() {
  const SCRIPT_URL = document.currentScript ? document.currentScript.src : window.location.origin + '/embed.js';
  const BASE_URL = new URL(SCRIPT_URL).origin;

  function initVixoraEmbeds() {
    // 1. Mount Video Creator Containers
    const videoTargets = document.querySelectorAll('#vixora-video-creator, [data-vixora-creator], vixora-video-creator');
    videoTargets.forEach(target => {
      if (target.dataset.vixoraMounted) return;
      target.dataset.vixoraMounted = 'true';

      const apiKey = target.dataset.apiKey || target.getAttribute('api-key') || 'vx_live_vixora_prod_89f3a928b7e411d9c02';
      const theme = target.dataset.theme || target.getAttribute('theme') || 'dark';
      const height = target.dataset.height || target.getAttribute('height') || '740px';

      const iframe = document.createElement('iframe');
      iframe.src = BASE_URL + '/?embed=creator&apiKey=' + encodeURIComponent(apiKey) + '&theme=' + encodeURIComponent(theme);
      iframe.style.width = '100%';
      iframe.style.height = height;
      iframe.style.border = 'none';
      iframe.style.borderRadius = '24px';
      iframe.style.boxShadow = '0 20px 40px -15px rgba(0,0,0,0.5)';
      iframe.allow = 'camera; microphone; display-capture; clipboard-write;';
      target.appendChild(iframe);
    });

    // 2. Mount AI Assistant / Chat Containers
    const chatTargets = document.querySelectorAll('#vixora-ai-assistant, [data-vixora-assistant], vixora-ai-assistant');
    chatTargets.forEach(target => {
      if (target.dataset.vixoraMounted) return;
      target.dataset.vixoraMounted = 'true';

      const apiKey = target.dataset.apiKey || target.getAttribute('api-key') || 'vx_live_vixora_prod_89f3a928b7e411d9c02';
      const theme = target.dataset.theme || target.getAttribute('theme') || 'dark';
      const height = target.dataset.height || target.getAttribute('height') || '640px';

      const iframe = document.createElement('iframe');
      iframe.src = BASE_URL + '/?embed=chat&apiKey=' + encodeURIComponent(apiKey) + '&theme=' + encodeURIComponent(theme);
      iframe.style.width = '100%';
      iframe.style.height = height;
      iframe.style.border = 'none';
      iframe.style.borderRadius = '24px';
      iframe.style.boxShadow = '0 20px 40px -15px rgba(0,0,0,0.5)';
      iframe.allow = 'camera; microphone; display-capture; clipboard-write;';
      target.appendChild(iframe);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initVixoraEmbeds);
  } else {
    initVixoraEmbeds();
  }

  window.VixoraEmbed = {
    mount: initVixoraEmbeds,
    baseUrl: BASE_URL
  };
})();
`;
    res.send(embedJsCode);
  });

  // ==========================================================================
  // 9. GITHUB CODING AGENT & SELF-HEALING WORKSPACE ENDPOINTS
  // ==========================================================================

  app.get('/api/github/vixora-repo', (req, res) => {
    res.json({ ok: true, vixoraRepo: getVixoraSelfRepo() });
  });

  app.get('/api/github/status', async (req, res) => {
    try {
      const status = await getGitHubAuthStatus();
      res.json({ ok: true, vixoraRepo: getVixoraSelfRepo(), ...status });
    } catch (err: any) {
      res.status(500).json({ ok: false, connected: false, vixoraRepo: getVixoraSelfRepo(), error: err?.message || 'GitHub status check failed' });
    }
  });

  app.post('/api/github/config', async (req, res) => {
    try {
      const { token } = req.body || {};
      if (!token || typeof token !== 'string' || !token.trim()) {
        return res.status(400).json({ ok: false, error: 'A valid GitHub Personal Access Token is required.' });
      }
      const verification = await getGitHubAuthStatus(token.trim());
      if (!verification.connected) {
        return res.status(401).json({ ok: false, error: verification.error || 'GitHub token authentication failed.' });
      }
      setGitHubToken(token.trim());
      res.json({ ok: true, ...verification });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || 'Failed to configure GitHub token' });
    }
  });

  app.delete('/api/github/config', (req, res) => {
    clearGitHubToken();
    res.json({ ok: true, connected: false, user: null });
  });

  app.get('/api/github/repos', async (req, res) => {
    try {
      const repos = await listGitHubRepos(Number(req.query.per_page) || 40);
      res.json({ ok: true, count: repos.length, repos });
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Failed to list GitHub repositories' });
    }
  });

  app.post('/api/github/repos/create', async (req, res) => {
    try {
      const { name, description, isPrivate, autoInit } = req.body || {};
      if (!name) return res.status(400).json({ ok: false, error: 'Repository "name" is required.' });
      const repo = await createGitHubRepo({ name, description, isPrivate, autoInit });
      res.status(201).json({ ok: true, repo });
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Failed to create repository' });
    }
  });

  app.get('/api/github/repos/tree', async (req, res) => {
    try {
      const fullName = String(req.query.full_name || '');
      const branch = req.query.branch ? String(req.query.branch) : undefined;
      if (!fullName) return res.status(400).json({ ok: false, error: 'Query parameter "full_name" (owner/repo) is required.' });
      const tree = await getGitHubRepoTree(fullName, branch);
      res.json({ ok: true, ...tree });
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Failed to load repository tree' });
    }
  });

  app.get('/api/github/repos/file', async (req, res) => {
    try {
      const fullName = String(req.query.full_name || '');
      const filePath = String(req.query.path || '');
      const ref = req.query.ref ? String(req.query.ref) : undefined;
      if (!fullName || !filePath) {
        return res.status(400).json({ ok: false, error: 'Query parameters "full_name" and "path" are required.' });
      }
      const file = await getGitHubFileContent(fullName, filePath, ref);
      res.json({ ok: true, ...file });
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Failed to read repository file' });
    }
  });

  app.post('/api/github/repos/commit', async (req, res) => {
    try {
      const { fullName, branch, message, files } = req.body || {};
      if (!fullName || !Array.isArray(files) || files.length === 0) {
        return res.status(400).json({ ok: false, error: '"fullName" and non-empty "files" array are required.' });
      }
      const result = await commitFilesToGitHubRepo({
        fullName,
        branch,
        message: message || 'chore: update via Vixora Coding Agent',
        files
      });
      res.json({ ok: true, ...result });
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Failed to commit files to GitHub' });
    }
  });

  app.post('/api/github/build-app', async (req, res) => {
    try {
      const { prompt, repoName, existingRepoFullName, appType, isPrivate, deployPages } = req.body || {};
      if (!prompt) return res.status(400).json({ ok: false, error: '"prompt" is required to build an app or website.' });
      const result = await buildWebsiteOrAppOnGitHub({
        prompt,
        repoName,
        existingRepoFullName,
        appType,
        isPrivate,
        deployPages
      });
      res.json({ ok: true, result });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || 'Failed to build app on GitHub' });
    }
  });

  app.post('/api/github/modify-repo', async (req, res) => {
    try {
      const { fullName, instruction, branch, targetFilePaths } = req.body || {};
      if (!fullName || !instruction) {
        return res.status(400).json({ ok: false, error: '"fullName" and "instruction" are required.' });
      }
      const result = await modifyGitHubRepo({ fullName, instruction, branch, targetFilePaths });
      res.json({ ok: true, result });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || 'Failed to modify GitHub repository' });
    }
  });

  app.post('/api/github/sync-vixora', async (req, res) => {
    try {
      const { fullName, newRepoName, commitMessage, isPrivate } = req.body || {};
      const result = await pushWorkspaceToGitHub({ fullName, newRepoName, commitMessage, isPrivate });
      res.json({ ok: true, result });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || 'Failed to sync Vixora workspace to GitHub' });
    }
  });

  app.get('/api/coder/files', (req, res) => {
    try {
      const files = listWorkspaceFiles();
      res.json({ ok: true, count: files.length, files });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || 'Failed to list workspace files' });
    }
  });

  app.get('/api/coder/read', (req, res) => {
    try {
      const relPath = String(req.query.path || '');
      if (!relPath) return res.status(400).json({ ok: false, error: 'Query parameter "path" is required.' });
      const file = readWorkspaceFile(relPath);
      res.json({ ok: true, ...file });
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Failed to read workspace file' });
    }
  });

  app.post('/api/coder/diagnose', async (req, res) => {
    try {
      const diagnostics = await runWorkspaceDiagnostics();
      res.json({ ok: true, diagnostics });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || 'Diagnostics run failed' });
    }
  });

  app.post('/api/coder/self-heal', async (req, res) => {
    try {
      const { issueDescription, targetFiles, autoApply, pushToGitHubRepo } = req.body || {};
      const result = await selfDiagnoseAndUpdateVixora({
        issueDescription,
        targetFiles,
        autoApply,
        pushToGitHubRepo
      });
      res.json({ ok: true, result });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || 'Self-heal execution failed' });
    }
  });

  const activeCodingAgentRuns = new Map<string, AbortController>();

  app.post('/api/coder/agent-stop', (req, res) => {
    const { runId, abortAll } = req.body || {};
    let stopped = 0;

    if (typeof runId === 'string' && runId.trim()) {
      const controller = activeCodingAgentRuns.get(runId.trim());
      if (controller) {
        controller.abort();
        activeCodingAgentRuns.delete(runId.trim());
        stopped = 1;
      }
    } else if (abortAll) {
      for (const [id, controller] of activeCodingAgentRuns.entries()) {
        controller.abort();
        activeCodingAgentRuns.delete(id);
        stopped += 1;
      }
    }

    res.json({ ok: true, stopped });
  });

  app.post('/api/coder/agent-run', async (req, res) => {
    const { prompt, history, model, temperature, systemInstruction, runId } = req.body || {};
    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ ok: false, error: 'Field "prompt" is required.' });
    }

    const activeRunId =
      typeof runId === 'string' && runId.trim()
        ? runId.trim()
        : `run_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const abortController = new AbortController();
    activeCodingAgentRuns.set(activeRunId, abortController);
    let streamClosed = false;

    const triggerAbort = () => {
      streamClosed = true;
      if (!abortController.signal.aborted) {
        abortController.abort();
      }
    };

    req.on('aborted', triggerAbort);
    res.on('close', () => {
      streamClosed = true;
      if (!res.writableEnded) {
        triggerAbort();
      }
    });

    const emitEvent = (event: any) => {
      if (streamClosed || res.writableEnded || abortController.signal.aborted) return;
      try {
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      } catch {
        // ignore write after close
      }
    };

    try {
      await runAutonomousCodingAgentLoop({
        prompt: prompt.trim(),
        history: Array.isArray(history) ? history : [],
        model: typeof model === 'string' && model.trim() ? model.trim() : undefined,
        temperature: typeof temperature === 'number' ? temperature : 0.3,
        systemInstruction:
          typeof systemInstruction === 'string' && systemInstruction.trim()
            ? systemInstruction
            : undefined,
        signal: abortController.signal,
        emit: emitEvent
      });
    } catch (err: any) {
      if (!abortController.signal.aborted) {
        emitEvent({
          type: 'done',
          summary: `Coding agent failed: ${err?.message || 'Unexpected error'}`,
          modifiedFiles: [],
          readFiles: [],
          checksRun: [],
          error: err?.message || 'Unexpected error'
        });
      }
    } finally {
      activeCodingAgentRuns.delete(activeRunId);
      if (!streamClosed && !res.writableEnded) {
        res.end();
      }
    }
  });

  // ==========================================================================
  // 10. VERCEL DEPLOYMENT ENGINE ENDPOINTS (Token read strictly from secrets)
  // ==========================================================================

  app.get('/api/vercel/status', async (req, res) => {
    try {
      const status = await getVercelAuthStatus();
      res.json({ ok: true, ...status });
    } catch (err: any) {
      res.status(500).json({ ok: false, configured: false, connected: false, error: err?.message || 'Vercel status check failed' });
    }
  });

  app.get('/api/vercel/projects', async (req, res) => {
    try {
      const limit = Number(req.query.limit) || 25;
      const teamId = req.query.teamId ? String(req.query.teamId) : undefined;
      const projects = await listVercelProjects(limit, teamId);
      res.json({ ok: true, count: projects.length, projects });
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Failed to list Vercel projects' });
    }
  });

  app.get('/api/vercel/deployments', async (req, res) => {
    try {
      const projectId = req.query.projectId ? String(req.query.projectId) : undefined;
      const limit = Number(req.query.limit) || 20;
      const teamId = req.query.teamId ? String(req.query.teamId) : undefined;
      const deployments = await listVercelDeployments(projectId, limit, teamId);
      res.json({ ok: true, count: deployments.length, deployments });
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Failed to list Vercel deployments' });
    }
  });

  app.get('/api/vercel/deployment/:id', async (req, res) => {
    try {
      const teamId = req.query.teamId ? String(req.query.teamId) : undefined;
      const deployment = await getVercelDeploymentStatus(req.params.id, teamId);
      res.json({ ok: true, deployment });
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Failed to fetch Vercel deployment status' });
    }
  });

  app.post('/api/vercel/deploy-app', async (req, res) => {
    try {
      const { prompt, projectName, appType, target, alsoPushToGitHub, githubRepoName, isPrivate, teamId } = req.body || {};
      if (!prompt) {
        return res.status(400).json({ ok: false, error: '"prompt" is required to build and deploy a website/app to Vercel.' });
      }
      const result = await deployWebsiteOrAppToVercel({
        prompt,
        projectName,
        appType,
        target,
        alsoPushToGitHub,
        githubRepoName,
        isPrivate,
        teamId
      });
      res.json({ ok: true, result });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || 'Failed to deploy website/app to Vercel' });
    }
  });

  app.post('/api/vercel/deploy-repo', async (req, res) => {
    try {
      const { fullName, projectName, branch, target, teamId } = req.body || {};
      if (!fullName) {
        return res.status(400).json({ ok: false, error: '"fullName" (owner/repo) is required.' });
      }
      const result = await deployGitHubRepoToVercel({ fullName, projectName, branch, target, teamId });
      res.json({ ok: true, result });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || 'Failed to deploy GitHub repository to Vercel' });
    }
  });

  app.post('/api/vercel/deploy-vixora', async (req, res) => {
    try {
      const { projectName, target, teamId } = req.body || {};
      const result = await deployVixoraWorkspaceToVercel({ projectName, target, teamId });
      res.json({ ok: true, result });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || 'Failed to deploy Vixora workspace to Vercel' });
    }
  });

  app.post('/api/vercel/deploy-files', async (req, res) => {
    try {
      const { projectName, files, target, teamId } = req.body || {};
      if (!projectName || !Array.isArray(files) || files.length === 0) {
        return res.status(400).json({ ok: false, error: '"projectName" and non-empty "files" array are required.' });
      }
      const result = await deployFilesToVercel({ projectName, files, target, teamId });
      res.json({ ok: true, result });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || 'Failed to deploy files to Vercel' });
    }
  });

  // ==========================================================================
  // 11. IN-APP MINI APPS PLATFORM ENDPOINTS (NO GITHUB REQUIRED)
  // ==========================================================================

  app.get('/api/mini-apps', (req, res) => {
    try {
      const apps = listMiniApps();
      res.json({ ok: true, count: apps.length, apps });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || 'Failed to load mini apps' });
    }
  });

  app.get('/api/mini-apps/:id', (req, res) => {
    const appItem = getMiniAppById(req.params.id);
    if (!appItem) {
      return res.status(404).json({ ok: false, error: 'Mini app not found' });
    }
    res.json({ ok: true, app: appItem });
  });

  app.post('/api/mini-apps/generate', async (req, res) => {
    try {
      const { prompt, name, category, existingAppId, existingHtml } = req.body || {};
      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        return res.status(400).json({ ok: false, error: 'A prompt describing the mini app is required.' });
      }
      const created = await generateInAppMiniApp({
        prompt,
        name: typeof name === 'string' ? name : undefined,
        category: typeof category === 'string' ? category : undefined,
        existingAppId: typeof existingAppId === 'string' ? existingAppId : undefined,
        existingHtml: typeof existingHtml === 'string' ? existingHtml : undefined,
      });
      res.json({ ok: true, app: created });
    } catch (err: any) {
      console.error('[MiniApp Generate Error]:', err);
      res.status(500).json({ ok: false, error: err?.message || 'Failed to generate mini app' });
    }
  });

  app.post('/api/mini-apps', (req, res) => {
    try {
      const { id, name, description, category, icon, html, summary, prompt } = req.body || {};
      if (!name || typeof name !== 'string' || !html || typeof html !== 'string') {
        return res.status(400).json({ ok: false, error: 'Both "name" and "html" are required.' });
      }
      const saved = saveMiniApp({ id, name, description, category, icon, html, summary, prompt });
      res.json({ ok: true, app: saved });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || 'Failed to save mini app' });
    }
  });

  app.put('/api/mini-apps/:id', (req, res) => {
    try {
      const patch = req.body || {};
      const updated = updateMiniApp(req.params.id, patch);
      if (!updated) {
        return res.status(404).json({ ok: false, error: 'Mini app not found' });
      }
      res.json({ ok: true, app: updated });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || 'Failed to update mini app' });
    }
  });

  app.delete('/api/mini-apps/:id', (req, res) => {
    try {
      const removed = deleteMiniApp(req.params.id);
      if (!removed) {
        return res.status(404).json({ ok: false, error: 'Mini app not found' });
      }
      res.json({ ok: true });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || 'Failed to delete mini app' });
    }
  });

  // ==========================================================================
  // VITE DEV MIDDLEWARE & PRODUCTION STATIC SERVING
  // ==========================================================================

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('index.html') || filePath.endsWith('sw.js')) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        }
      }
    }));
    app.get('*all', (req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  const liveWss = new WebSocketServer({ noServer: true });

  const liveToolDeclarations: FunctionDeclaration[] = [
    {
      name: 'navigateToTab',
      description: 'Switch between different modules of the app.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          tab: {
            type: Type.STRING,
            description: 'The name of the tab to open: studio, scripts, videos, voiceover, more, contact, profile.',
            enum: ['studio', 'scripts', 'videos', 'voiceover', 'more', 'contact', 'profile']
          }
        },
        required: ['tab']
      }
    },
    {
      name: 'generateScript',
      description: 'Generates a professional YouTube script based on a topic.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          topic: { type: Type.STRING, description: 'The topic for the video script.' }
        },
        required: ['topic']
      }
    },
    {
      name: 'sourceVideo',
      description: 'Finds stock video clips based on a provided script text.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          script: { type: Type.STRING, description: 'The text script to find matching videos for.' }
        },
        required: ['script']
      }
    },
    {
      name: 'createFullAutopilotVideo',
      description: 'Cooks the video automatically for a topic.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          topic: { type: Type.STRING, description: 'The topic/theme for the video.' }
        },
        required: ['topic']
      }
    },
    {
      name: 'configureAndCreateAutopilotVideo',
      description: 'Cooks the video automatically with explicit user preferences for aspect ratio, duration, and search web trends.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          topic: { type: Type.STRING, description: 'The topic or theme for the video.' },
          aspectRatio: {
            type: Type.STRING,
            description: 'The video frame shape: "vertical" (9:16 Shorts/Reels), "horizontal" (16:9 YouTube), or "square" (1:1).',
            enum: ['vertical', 'horizontal', 'square']
          },
          duration: { type: Type.STRING, description: 'The target video duration e.g. "15s", "30s", "60s", or "2min".' },
          useWebSearchTrends: { type: Type.BOOLEAN, description: 'Whether to search live Google web trends for fresh facts before scripting.' }
        },
        required: ['topic']
      }
    },
    {
      name: 'setVideoPreferences',
      description: 'Updates default video layout settings like aspect ratio and target duration.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          aspectRatio: { type: Type.STRING, enum: ['vertical', 'horizontal', 'square'], description: 'Desired aspect ratio' },
          duration: { type: Type.STRING, description: 'Desired video length e.g. "15s", "30s", "60s"' }
        }
      }
    },
    {
      name: 'learnUserCustomSkill',
      description: 'Saves a new custom skill, workflow preference, or brand rule learned from the user into Vixora AI skill memory.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          skillName: { type: Type.STRING, description: 'Name of the skill or rule learned, e.g. "Forex 9:16 30s Fast Pace"' },
          skillDescription: { type: Type.STRING, description: 'Detailed explanation of what the user wants for this skill.' },
          preferenceData: { type: Type.STRING, description: 'Additional JSON or key-value preferences.' },
          category: { type: Type.STRING, enum: ['format', 'voice', 'style', 'custom'] }
        },
        required: ['skillName', 'skillDescription']
      }
    },
    {
      name: 'searchWebTrends',
      description: 'Searches live Google web trends for fresh breaking news or facts about a topic.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          query: { type: Type.STRING, description: 'The search query or topic.' }
        },
        required: ['query']
      }
    }
  ];

  httpServer.on('upgrade', (request, socket, head) => {
    try {
      const reqPath = (request.url || '').split('?')[0];
      if (reqPath === '/ws/live') {
        liveWss.handleUpgrade(request, socket, head, (ws) => {
          liveWss.emit('connection', ws, request);
        });
      } else {
        socket.destroy();
      }
    } catch {
      socket.destroy();
    }
  });

  liveWss.on('connection', (clientWs: WebSocket) => {
    let liveSession: any = null;
    let isClosing = false;
    let isStarting = false;

    const sendToClient = (payload: Record<string, any>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        try {
          clientWs.send(JSON.stringify(payload));
        } catch {}
      }
    };

    const cleanupLiveSession = () => {
      isClosing = true;
      if (liveSession) {
        try {
          liveSession.close();
        } catch {}
        liveSession = null;
      }
    };

    clientWs.on('message', async (rawData) => {
      if (isClosing) return;
      let msg: any = null;
      try {
        msg = JSON.parse(rawData.toString());
      } catch {
        return;
      }

      if (msg.type === 'start') {
        if (liveSession || isStarting) return;
        isStarting = true;

        const apiKey = (process.env.GEMINI_API_KEY || process.env.API_KEY || '').trim();
        if (!apiKey) {
          sendToClient({
            type: 'error',
            message: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.'
          });
          clientWs.close();
          return;
        }

        const userFullName = typeof msg.userFullName === 'string' && msg.userFullName.trim() ? msg.userFullName.trim() : 'Creator';
        const voiceName = typeof msg.voiceName === 'string' && msg.voiceName.trim() ? msg.voiceName.trim() : 'Kore';

        try {
          const liveAi = new GoogleGenAI({
            apiKey,
            apiVersion: 'v1beta',
            httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
          });

          const session = await liveAi.live.connect({
            model: 'gemini-3.8-live',
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName } }
              },
              outputAudioTranscription: {},
              inputAudioTranscription: {},
              tools: [{ functionDeclarations: liveToolDeclarations }],
              systemInstruction: `You are 'Vixora' (Visora AI), the energetic, vibrant, warm, and brilliant Nigerian AI Creator Assistant & Video Producer! Address the user warmly by name (${userFullName}). Your voice and vibe are lively, witty, supportive, creative, and enthusiastic with authentic warm Nigerian energy. Speak dynamically and concisely. No asterisks (*).

CRITICAL CALL INITIATION RULE:
When the live session connects, YOU MUST START THE CONVERSATION FIRST! Greet ${userFullName} with your signature energetic Nigerian Vixora persona, welcome them to the live studio call, and ask what video topic or content idea you two are building today!

INTERACTIVE VIDEO CREATION FLOW:
1. When the user asks you to make, create, generate, or cook a video, ask or confirm Topic, Aspect Ratio (9:16 Vertical or 16:9 Horizontal), and Duration (15s, 30s, 60s, or 2min), then call 'configureAndCreateAutopilotVideo'.
2. When the user teaches you a preference, rule, or workflow, call 'learnUserCustomSkill' to save it.`
            },
            callbacks: {
              onopen: () => {
                sendToClient({ type: 'ready' });
              },
              onmessage: (message: LiveServerMessage) => {
                if (isClosing) return;
                const serverContent = message.serverContent;
                if (serverContent?.outputTranscription?.text) {
                  sendToClient({ type: 'output_transcript', text: serverContent.outputTranscription.text });
                }
                if (serverContent?.inputTranscription?.text) {
                  sendToClient({ type: 'input_transcript', text: serverContent.inputTranscription.text });
                }
                if (serverContent?.interrupted) {
                  sendToClient({ type: 'interrupted' });
                }
                for (const part of serverContent?.modelTurn?.parts ?? []) {
                  if (part.inlineData?.data) {
                    sendToClient({ type: 'audio', data: part.inlineData.data });
                  }
                }
                if (message.toolCall?.functionCalls?.length) {
                  sendToClient({ type: 'tool_call', functionCalls: message.toolCall.functionCalls });
                }
              },
              onerror: (err: any) => {
                console.error('[Server Live API error]:', err?.message || err);
                sendToClient({
                  type: 'error',
                  message: err?.message || 'Live voice connection encountered an error.'
                });
              },
              onclose: () => {
                sendToClient({ type: 'closed' });
                if (clientWs.readyState === WebSocket.OPEN) {
                  clientWs.close();
                }
              }
            }
          });

          if (isClosing) {
            try { session.close(); } catch {}
            return;
          }

          liveSession = session;
          try {
            session.sendClientContent({
              turns: [
                {
                  role: 'user',
                  parts: [
                    {
                      text: `[System Event: Live voice call connected. Speak first right now to greet ${userFullName} warmly in your signature energetic Nigerian Vixora persona and ask what video or app idea we are creating today.]`
                    }
                  ]
                }
              ],
              turnComplete: true
            });
          } catch {}
        } catch (connectErr: any) {
          console.error('[Live API connect failure]:', connectErr?.message || connectErr);
          sendToClient({
            type: 'error',
            message: connectErr?.message || 'Failed to establish live Gemini voice session.'
          });
          clientWs.close();
        } finally {
          isStarting = false;
        }
        return;
      }

      if (!liveSession) return;

      if (msg.type === 'audio' && typeof msg.data === 'string' && msg.data.length > 0) {
        try {
          liveSession.sendRealtimeInput({
            audio: { data: msg.data, mimeType: 'audio/pcm;rate=16000' }
          });
        } catch {}
        return;
      }

      if (msg.type === 'tool_response' && Array.isArray(msg.functionResponses)) {
        try {
          liveSession.sendToolResponse({ functionResponses: msg.functionResponses });
        } catch {}
        return;
      }

      if (msg.type === 'stop') {
        cleanupLiveSession();
        clientWs.close();
      }
    });

    clientWs.on('close', cleanupLiveSession);
    clientWs.on('error', cleanupLiveSession);
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`[Vixora Server] Video Engine & Live WS running on http://0.0.0.0:${PORT}`);
    console.log(`[Vixora Server] Endpoints: POST /api/public/v1/videos/create, GET /api/public/v1/videos/status, WS /ws/live`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
