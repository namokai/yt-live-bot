const fetch = require('node-fetch');

const YT_API_BASE = 'https://www.googleapis.com/youtube/v3';

function youtubeWatchUrl(videoId) {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

async function fetchYouTube(endpoint, params = {}) {
  const query = new URLSearchParams({ ...params, key: process.env.YT_API_KEY });
  const res = await fetch(`${YT_API_BASE}/${endpoint}?${query.toString()}`);
  return res.json();
}

const channelAvatars = {};

async function getChannelAvatar(channelId) {
  if (channelAvatars[channelId]) return channelAvatars[channelId];
  const data = await fetchYouTube('channels', { part: 'snippet', id: channelId });
  const avatar = data.items?.[0]?.snippet?.thumbnails?.default?.url || null;
  channelAvatars[channelId] = avatar;
  return avatar;
}

module.exports = { YT_API_BASE, youtubeWatchUrl, fetchYouTube, getChannelAvatar };
