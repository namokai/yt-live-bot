const { Client, GatewayIntentBits } = require('discord.js');
const { appendToLog } = require('./utils/logger');
const { fetchYouTube, getChannelAvatar, youtubeWatchUrl } = require('./utils/youtube');
const { readJsonSafe, writeJson } = require('./utils/jsonFile');
const { buildVideoNotification } = require('./utils/notifier');

require('dotenv').config();

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

const DISCORD_CHANNEL_ID = process.env.DISCORD_CHANNEL_ID;
const STATUS_FILE = 'status.json';

// Tambahkan banyak Channel ID di sini:
const { youtubeChannels } = require('./utils/channels');


let status = readJsonSafe(STATUS_FILE, {});

function saveStatus() {
  writeJson(STATUS_FILE, status);
}

async function checkChannel(channelObj) {
  const channelId = channelObj.id;
  const discordChannel = await client.channels.fetch(DISCORD_CHANNEL_ID);
  const mentionRole = channelObj.roleId ? `<@&${channelObj.roleId}>` : '@here';

  try {
    // LIVE
    const liveData = await fetchYouTube('search', {
      part: 'snippet', channelId, type: 'video', eventType: 'live',
    });

    if (liveData.items && liveData.items.length > 0) {
      const liveVideo = liveData.items[0];
      const videoId = liveVideo.id.videoId;

      if (!status[channelId]?.liveId || status[channelId].liveId !== videoId) {
        status[channelId] = { ...status[channelId], liveId: videoId };
        saveStatus();

        const title = liveVideo.snippet.title;
        const thumbnail = liveVideo.snippet.thumbnails.medium.url;

        const message = buildVideoNotification({
          color: 0xff0000,
          title: `🔴 ${title}`,
          url: youtubeWatchUrl(videoId),
          thumbnail,
          authorName: channelObj.name,
          authorIcon: await getChannelAvatar(channelId),
          description: `📡 ${channelObj.name} is **LIVE now!**\n\n${liveVideo.snippet.description}`,
          timestamp: new Date(),
          footerText: 'YouTube Live Notifier',
          buttonLabel: '▶️ Tonton Sekarang',
        });

        try{
        await discordChannel.send({
          content: `🔴 **${channelObj.name}** sedang LIVE!`,
          ...message,
        });
        appendToLog({
        type: 'live',
        channelName: channelObj.name,
        videoId,
        title,
        url: youtubeWatchUrl(videoId)
        });

        console.log(`✅ Berhasil kirim embed LIVE ${channelObj.name}`);
      }
       catch (err) {
        console.error(`❌ Gagal kirim embed LIVE ${channelObj.name}:`, err);
      }
      }
    }

    // UPCOMING
    const upcomingData = await fetchYouTube('search', {
      part: 'snippet', channelId, type: 'video', eventType: 'upcoming',
    });

    if (upcomingData.items && upcomingData.items.length > 0) {
      const upcoming = upcomingData.items[0];
      const videoId = upcoming.id.videoId;

      const detailData = await fetchYouTube('videos', {
        part: 'liveStreamingDetails', id: videoId,
      });
      const video = detailData.items[0];
      if (!video) return;

      const scheduledStartTime = video.liveStreamingDetails.scheduledStartTime;
      const scheduledTime = new Date(scheduledStartTime);
      const now = new Date();
      const diffMinutes = (scheduledTime - now) / 60000;

      const alreadyNotified = status[channelId]?.scheduledId === videoId;
      if (diffMinutes <= 10 && diffMinutes > 0 && !alreadyNotified) {
        status[channelId] = { ...status[channelId], scheduledId: videoId };
        saveStatus();

        const message = buildVideoNotification({
          color: 0xffff00,
          title: `🕒 Jadwal Live: ${upcoming.snippet.title}`,
          url: youtubeWatchUrl(videoId),
          thumbnail: upcoming.snippet.thumbnails.medium.url,
          authorName: channelObj.name,
          authorIcon: await getChannelAvatar(channelId),
          description: `📅 **${channelObj.name}** akan live dalam ${Math.round(diffMinutes)} menit!`,
          timestamp: scheduledTime,
          footerText: 'YouTube Schedule Notifier',
          buttonLabel: '🔔 Tonton Nanti',
        });

        await discordChannel.send({
          content: `${mentionRole} 🗓️ Jadwal Live dari **${channelObj.name}**`,
          ...message,
        });
        appendToLog({
        type: 'upcoming',
        channelName: channelObj.name,
        videoId,
        title: upcoming.snippet.title,
        url: youtubeWatchUrl(videoId)
        });

        console.log(`✅ Berhasil kirim embed UPCOMING ${channelObj.name}`);
      }
    }

    // UPLOAD
    const latestData = await fetchYouTube('search', {
      part: 'snippet', channelId, type: 'video', order: 'date', maxResults: 1,
    });

    if (latestData.items && latestData.items.length > 0) {
      const latest = latestData.items[0];
      const videoId = latest.id.videoId;
      const isLiveType = latest.snippet.liveBroadcastContent !== 'none';

      if (!isLiveType && (!status[channelId]?.latestUploadId || status[channelId].latestUploadId !== videoId)) {
        status[channelId] = { ...status[channelId], latestUploadId: videoId };
        saveStatus();

        const message = buildVideoNotification({
          color: 0x00aaff,
          title: `🎥 Video Baru: ${latest.snippet.title}`,
          url: youtubeWatchUrl(videoId),
          thumbnail: latest.snippet.thumbnails.medium.url,
          authorName: channelObj.name,
          authorIcon: await getChannelAvatar(channelId),
          description: `✨ **${channelObj.name}** baru saja mengupload video!`,
          timestamp: new Date(latest.snippet.publishedAt),
          footerText: 'YouTube Upload Notifier',
          buttonLabel: '▶️ Tonton Video',
        });

        await discordChannel.send({
          content: `🆕 Upload baru dari **${channelObj.name}**`,
          ...message,
        });
        appendToLog({
        type: 'upload',
        channelName: channelObj.name,
        videoId,
        title: latest.snippet.title,
        url: youtubeWatchUrl(videoId)
        });

        console.log(`✅ Berhasil kirim embed UPLOAD ${channelObj.name}`);
      }
    }

  } catch (err) {
    console.error(`❌ Gagal kirim embed UPLOAD ${channelObj.name}:`, err.message);
  }
}

client.once('ready', () => {
  console.log(`🤖 Bot aktif sebagai ${client.user.tag}`);
  youtubeChannels.forEach(checkChannel);
  setInterval(() => youtubeChannels.forEach(checkChannel), 2 * 60 * 1000);
});

client.login(process.env.BOT_TOKEN);
module.exports.youtubeChannels = youtubeChannels;

