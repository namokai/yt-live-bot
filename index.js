const { Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const fetch = require('node-fetch');
const fs = require('fs');
const { appendToLog } = require('./utils/logger');

require('dotenv').config();

const path = require('path');

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

const YT_API_KEY = process.env.YT_API_KEY;
const DISCORD_CHANNEL_ID = process.env.DISCORD_CHANNEL_ID;
const STATUS_FILE = 'status.json';

const requiredEnv = { BOT_TOKEN: process.env.BOT_TOKEN, YT_API_KEY, DISCORD_CHANNEL_ID };
const missingEnv = Object.keys(requiredEnv).filter((key) => !requiredEnv[key]);
if (missingEnv.length > 0) {
  console.error(`❌ Environment variable wajib belum diset: ${missingEnv.join(', ')}`);
  process.exit(1);
}

// Tambahkan banyak Channel ID di sini:
const { youtubeChannels } = require('./utils/channels');


let status = {};
try {
  status = JSON.parse(fs.readFileSync(STATUS_FILE));
} catch (err) {
  if (err.code === 'ENOENT') {
    console.log(`ℹ️ ${STATUS_FILE} belum ada, memulai dengan status kosong.`);
  } else {
    console.error(`⚠️ Gagal membaca ${STATUS_FILE}, memulai dengan status kosong:`, err.message);
  }
  status = {};
}

function saveStatus() {
  try {
    fs.writeFileSync(STATUS_FILE, JSON.stringify(status, null, 2));
  } catch (err) {
    console.error(`❌ Gagal menyimpan ${STATUS_FILE}:`, err.message);
  }
}

async function fetchYouTube(url) {
  const res = await fetch(url);
  let data;
  try {
    data = await res.json();
  } catch (err) {
    throw new Error(`Respon YouTube API bukan JSON (HTTP ${res.status}): ${err.message}`);
  }
  if (!res.ok || data.error) {
    const reason = data?.error?.message || `HTTP ${res.status}`;
    throw new Error(`YouTube API error: ${reason}`);
  }
  return data;
}

// ✅ Tambahkan di sini!
const channelAvatars = {};

async function getChannelAvatar(channelId) {
  if (channelAvatars[channelId]) return channelAvatars[channelId];
  try {
    const url = `https://www.googleapis.com/youtube/v3/channels?part=snippet&id=${channelId}&key=${YT_API_KEY}`;
    const data = await fetchYouTube(url);
    const avatar = data.items?.[0]?.snippet?.thumbnails?.default?.url || null;
    channelAvatars[channelId] = avatar;
    return avatar;
  } catch (err) {
    console.error(`⚠️ Gagal mengambil avatar channel ${channelId}:`, err.message);
    return null;
  }
}

async function checkChannel(channelObj) {
  const channelId = channelObj.id;
  let discordChannel;
  try {
    discordChannel = await client.channels.fetch(DISCORD_CHANNEL_ID);
  } catch (err) {
    console.error(`❌ Gagal mengambil Discord channel ${DISCORD_CHANNEL_ID}:`, err.message);
    return;
  }
  if (!discordChannel) {
    console.error(`❌ Discord channel ${DISCORD_CHANNEL_ID} tidak ditemukan.`);
    return;
  }
  const mentionRole = channelObj.roleId ? `<@&${channelObj.roleId}>` : '@here';

  try {
    // LIVE
    const liveUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&channelId=${channelId}&type=video&eventType=live&key=${YT_API_KEY}`;
    const liveData = await fetchYouTube(liveUrl);

    if (liveData.items && liveData.items.length > 0) {
      const liveVideo = liveData.items[0];
      const videoId = liveVideo.id.videoId;

      if (!status[channelId]?.liveId || status[channelId].liveId !== videoId) {
        const title = liveVideo.snippet.title;
        const thumbnail = liveVideo.snippet.thumbnails.medium.url;

        const embed = new EmbedBuilder()
          .setColor(0xff0000)
          .setTitle(`🔴 ${title}`)
          .setURL(`https://www.youtube.com/watch?v=${videoId}`)
          .setAuthor({ name: channelObj.name, iconURL: await getChannelAvatar(channelId) })
          .setThumbnail(thumbnail)
          .setDescription(`📡 ${channelObj.name} is **LIVE now!**\n\n${liveVideo.snippet.description}`)
          .setTimestamp(new Date())
          .setFooter({ text: 'YouTube Live Notifier' });

        const button = new ButtonBuilder()
          .setLabel('▶️ Tonton Sekarang')
          .setStyle(ButtonStyle.Link)
          .setURL(`https://www.youtube.com/watch?v=${videoId}`);

        const row = new ActionRowBuilder().addComponents(button);

        try {
          await discordChannel.send({
            content: `🔴 **${channelObj.name}** sedang LIVE!`,
            embeds: [embed],
            components: [row],
          });
          status[channelId] = { ...status[channelId], liveId: videoId };
          saveStatus();
          appendToLog({
            type: 'live',
            channelName: channelObj.name,
            videoId,
            title,
            url: `https://www.youtube.com/watch?v=${videoId}`,
          });

          console.log(`✅ Berhasil kirim embed LIVE ${channelObj.name}`);
        } catch (err) {
          console.error(`❌ Gagal kirim embed LIVE ${channelObj.name}:`, err.message);
        }
      }
    }

    // UPCOMING
    const upcomingUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&channelId=${channelId}&type=video&eventType=upcoming&key=${YT_API_KEY}`;
    const upcomingData = await fetchYouTube(upcomingUrl);

    if (upcomingData.items && upcomingData.items.length > 0) {
      const upcoming = upcomingData.items[0];
      const videoId = upcoming.id.videoId;

      const detailData = await fetchYouTube(`https://www.googleapis.com/youtube/v3/videos?part=liveStreamingDetails&id=${videoId}&key=${YT_API_KEY}`);
      const video = detailData.items?.[0];
      const scheduledStartTime = video?.liveStreamingDetails?.scheduledStartTime;
      if (scheduledStartTime) {
      const scheduledTime = new Date(scheduledStartTime);
      const now = new Date();
      const diffMinutes = (scheduledTime - now) / 60000;

      const alreadyNotified = status[channelId]?.scheduledId === videoId;
      if (diffMinutes <= 10 && diffMinutes > 0 && !alreadyNotified) {
        const embed = new EmbedBuilder()
          .setColor(0xffff00)
          .setTitle(`🕒 Jadwal Live: ${upcoming.snippet.title}`)
          .setURL(`https://www.youtube.com/watch?v=${videoId}`)
          .setThumbnail(upcoming.snippet.thumbnails.medium.url)
          .setAuthor({ name: channelObj.name, iconURL: await getChannelAvatar(channelId) })
          .setDescription(`📅 **${channelObj.name}** akan live dalam ${Math.round(diffMinutes)} menit!`)
          .setTimestamp(scheduledTime)
          .setFooter({ text: 'YouTube Schedule Notifier' });

        const button = new ButtonBuilder()
          .setLabel('🔔 Tonton Nanti')
          .setStyle(ButtonStyle.Link)
          .setURL(`https://www.youtube.com/watch?v=${videoId}`);

        const row = new ActionRowBuilder().addComponents(button);

        try {
          await discordChannel.send({
            content: `${mentionRole} 🗓️ Jadwal Live dari **${channelObj.name}**`,
            embeds: [embed],
            components: [row],
          });
          status[channelId] = { ...status[channelId], scheduledId: videoId };
          saveStatus();
          appendToLog({
            type: 'upcoming',
            channelName: channelObj.name,
            videoId,
            title: upcoming.snippet.title,
            url: `https://www.youtube.com/watch?v=${videoId}`,
          });

          console.log(`✅ Berhasil kirim embed UPCOMING ${channelObj.name}`);
        } catch (err) {
          console.error(`❌ Gagal kirim embed UPCOMING ${channelObj.name}:`, err.message);
        }
      }
      }
    }

    // UPLOAD
    const latestUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&channelId=${channelId}&type=video&order=date&maxResults=1&key=${YT_API_KEY}`;
    const latestData = await fetchYouTube(latestUrl);

    if (latestData.items && latestData.items.length > 0) {
      const latest = latestData.items[0];
      const videoId = latest.id.videoId;
      const isLiveType = latest.snippet.liveBroadcastContent !== 'none';

      if (!isLiveType && (!status[channelId]?.latestUploadId || status[channelId].latestUploadId !== videoId)) {
        const embed = new EmbedBuilder()
          .setColor(0x00aaff)
          .setTitle(`🎥 Video Baru: ${latest.snippet.title}`)
          .setURL(`https://www.youtube.com/watch?v=${videoId}`)
          .setThumbnail(latest.snippet.thumbnails.medium.url)
          .setAuthor({ name: channelObj.name, iconURL: await getChannelAvatar(channelId) })
          .setDescription(`✨ **${channelObj.name}** baru saja mengupload video!`)
          .setTimestamp(new Date(latest.snippet.publishedAt))
          .setFooter({ text: 'YouTube Upload Notifier' });

        const button = new ButtonBuilder()
          .setLabel('▶️ Tonton Video')
          .setStyle(ButtonStyle.Link)
          .setURL(`https://www.youtube.com/watch?v=${videoId}`);

        const row = new ActionRowBuilder().addComponents(button);

        try {
          await discordChannel.send({
            content: `🆕 Upload baru dari **${channelObj.name}**`,
            embeds: [embed],
            components: [row],
          });
          status[channelId] = { ...status[channelId], latestUploadId: videoId };
          saveStatus();
          appendToLog({
            type: 'upload',
            channelName: channelObj.name,
            videoId,
            title: latest.snippet.title,
            url: `https://www.youtube.com/watch?v=${videoId}`,
          });

          console.log(`✅ Berhasil kirim embed UPLOAD ${channelObj.name}`);
        } catch (err) {
          console.error(`❌ Gagal kirim embed UPLOAD ${channelObj.name}:`, err.message);
        }
      }
    }

  } catch (err) {
    console.error(`❌ Gagal memproses channel ${channelObj.name}:`, err);
  }
}

client.once('ready', () => {
  console.log(`🤖 Bot aktif sebagai ${client.user.tag}`);
  youtubeChannels.forEach(checkChannel);
  setInterval(() => youtubeChannels.forEach(checkChannel), 2 * 60 * 1000);
});

process.on('unhandledRejection', (reason) => {
  console.error('❌ Unhandled promise rejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('❌ Uncaught exception:', err);
});

client.login(process.env.BOT_TOKEN).catch((err) => {
  console.error('❌ Gagal login ke Discord:', err.message);
  process.exit(1);
});
module.exports.youtubeChannels = youtubeChannels;

