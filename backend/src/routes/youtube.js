import { Router } from 'express';

const router = Router();

const CHANNEL_HANDLE = '@s8ul_chess';
const CHANNEL_URL = `https://www.youtube.com/${CHANNEL_HANDLE}`;
const CHANNEL_VIDEOS_URL = `${CHANNEL_URL}/videos`;
const CACHE_TTL_MS = 10 * 60 * 1000;
const MIN_REFRESH_INTERVAL_MS = 15 * 1000;
const MAX_VIDEOS = 8;

const REQUEST_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9',
  Cookie: 'SOCS=CAI;',
};

let cache = {
  channelId: null,
  channelTitle: 'S8UL Chess',
  videos: [],
  fetchedAt: 0,
};

function decodeEntities(text = '') {
  return String(text)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)))
    .trim();
}

async function fetchText(url) {
  const response = await fetch(url, {
    headers: REQUEST_HEADERS,
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} fetching ${url}`);
  }
  return response.text();
}

function extractChannelIdFromHtml(html) {
  const patterns = [
    /<link\s+rel="canonical"\s+href="https:\/\/www\.youtube\.com\/channel\/(UC[a-zA-Z0-9_-]{22})"/i,
    /<meta\s+itemprop="identifier"\s+content="(UC[a-zA-Z0-9_-]{22})"/i,
    /"externalId"\s*:\s*"(UC[a-zA-Z0-9_-]{22})"/,
    /"channelId"\s*:\s*"(UC[a-zA-Z0-9_-]{22})"/,
    /channel_id=(UC[a-zA-Z0-9_-]{22})/i,
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) return match[1];
  }
  return null;
}

function parseAtomFeed(xml) {
  const channelTitleMatch = xml.match(/<feed[\s\S]*?<title>([\s\S]*?)<\/title>/i);
  const channelTitle = channelTitleMatch ? decodeEntities(channelTitleMatch[1]) : 'S8UL Chess';

  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/gi) || [];
  const videos = [];

  for (const entry of entries) {
    const idMatch = entry.match(/<yt:videoId>([a-zA-Z0-9_-]{11})<\/yt:videoId>/i);
    if (!idMatch?.[1]) continue;

    const id = idMatch[1];
    const titleMatch = entry.match(/<title>([\s\S]*?)<\/title>/i);
    const publishedMatch = entry.match(/<published>([\s\S]*?)<\/published>/i);
    const thumbMatch = entry.match(/<media:thumbnail[^>]*url="([^"]+)"/i);

    videos.push({
      id,
      title: titleMatch ? decodeEntities(titleMatch[1]) : 'Untitled video',
      url: `https://www.youtube.com/watch?v=${id}`,
      thumbnail: thumbMatch?.[1] || `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
      publishedAt: publishedMatch ? publishedMatch[1].trim() : null,
      publishedText: '',
    });

    if (videos.length >= MAX_VIDEOS) break;
  }

  return { channelTitle, videos };
}

function extractVideosFromHtml(html) {
  const videos = [];
  const seen = new Set();
  const marker = '"videoRenderer":{"videoId":"';
  let cursor = 0;

  while (videos.length < MAX_VIDEOS) {
    const idx = html.indexOf(marker, cursor);
    if (idx === -1) break;

    const idStart = idx + marker.length;
    const id = html.slice(idStart, idStart + 11);
    cursor = idStart + 11;

    if (!/^[a-zA-Z0-9_-]{11}$/.test(id) || seen.has(id)) continue;

    const snippet = html.slice(cursor, cursor + 1400);
    const titleMatch = snippet.match(/"title":\{"runs":\[\{"text":"((?:\\.|[^"\\])*)"/);
    const publishedMatch = snippet.match(/"publishedTimeText":\{"simpleText":"([^"]+)"/);

    if (!titleMatch?.[1]) continue;

    let decodedTitle = titleMatch[1];
    try {
      decodedTitle = JSON.parse(`"${titleMatch[1]}"`);
    } catch {
      decodedTitle = decodeEntities(titleMatch[1]);
    }

    seen.add(id);
    videos.push({
      id,
      title: decodedTitle,
      url: `https://www.youtube.com/watch?v=${id}`,
      thumbnail: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
      publishedAt: null,
      publishedText: publishedMatch?.[1] || '',
    });
  }

  return videos;
}

async function fetchLatestVideos() {
  let channelId = cache.channelId;
  let channelHtml = '';

  if (!channelId) {
    channelHtml = await fetchText(CHANNEL_VIDEOS_URL);
    channelId = extractChannelIdFromHtml(channelHtml);
  }

  if (channelId) {
    try {
      const xml = await fetchText(
        `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`
      );
      const parsed = parseAtomFeed(xml);
      if (parsed.videos.length > 0) {
        return {
          channelId,
          channelTitle: parsed.channelTitle || 'S8UL Chess',
          videos: parsed.videos,
        };
      }
    } catch {
      // Fall through to HTML parser backup
    }
  }

  if (!channelHtml) {
    channelHtml = await fetchText(CHANNEL_VIDEOS_URL);
    if (!channelId) {
      channelId = extractChannelIdFromHtml(channelHtml);
    }
  }

  const fallbackVideos = extractVideosFromHtml(channelHtml);
  return {
    channelId,
    channelTitle: 'S8UL Chess',
    videos: fallbackVideos,
  };
}

router.get('/s8ul-chess', async (req, res) => {
  const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
  const now = Date.now();
  const cacheAge = now - cache.fetchedAt;
  const cacheValid = cache.videos.length > 0 && cacheAge < CACHE_TTL_MS;

  if (!forceRefresh && cacheValid) {
    return res.json({
      channelHandle: CHANNEL_HANDLE,
      channelTitle: cache.channelTitle,
      channelUrl: CHANNEL_URL,
      channelId: cache.channelId,
      videos: cache.videos,
      cached: true,
    });
  }

  if (forceRefresh && cacheAge < MIN_REFRESH_INTERVAL_MS && cache.videos.length > 0) {
    return res.json({
      channelHandle: CHANNEL_HANDLE,
      channelTitle: cache.channelTitle,
      channelUrl: CHANNEL_URL,
      channelId: cache.channelId,
      videos: cache.videos,
      cached: true,
    });
  }

  try {
    const fresh = await fetchLatestVideos();
    if (fresh.videos.length > 0) {
      cache = {
        channelId: fresh.channelId || cache.channelId,
        channelTitle: fresh.channelTitle || 'S8UL Chess',
        videos: fresh.videos,
        fetchedAt: now,
      };
    }

    return res.json({
      channelHandle: CHANNEL_HANDLE,
      channelTitle: cache.channelTitle,
      channelUrl: CHANNEL_URL,
      channelId: cache.channelId,
      videos: cache.videos,
      cached: false,
    });
  } catch (err) {
    console.warn('[YouTube] Failed to fetch @s8ul_chess videos:', err.message);
    if (cache.videos.length > 0) {
      return res.json({
        channelHandle: CHANNEL_HANDLE,
        channelTitle: cache.channelTitle,
        channelUrl: CHANNEL_URL,
        channelId: cache.channelId,
        videos: cache.videos,
        stale: true,
      });
    }
    return res.status(502).json({
      error: 'Unable to load recent videos from @s8ul_chess right now.',
      channelHandle: CHANNEL_HANDLE,
      channelTitle: 'S8UL Chess',
      channelUrl: CHANNEL_URL,
      videos: [],
    });
  }
});

export default router;
