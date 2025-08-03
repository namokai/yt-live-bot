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

// Tambahkan banyak Channel ID di sini:
const { youtubeChannels } = require('./utils/channels');


let status = {};
try {
  status = JSON.parse(fs.readFileSync(STATUS_FILE));
} catch {
  status = {};
}

function saveStatus() {
  fs.writeFileSync(STATUS_FILE, JSON.stringify(status, null, 2));
}

// ✅ Tambahkan di sini!
const channelAvatars = {};

async function getChannelAvatar(channelId) {
  if (channelAvatars[channelId]) return channelAvatars[channelId];
  const url = `https://www.googleapis.com/youtube/v3/channels?part=snippet&id=${channelId}&key=${YT_API_KEY}`;
  const res = await fetch(url);
  const data = await res.json();
  const avatar = data.items?.[0]?.snippet?.thumbnails?.default?.url || null;
  channelAvatars[channelId] = avatar;
  return avatar;
}

async function checkChannel(channelObj) {
  const channelId = channelObj.id;
  const discordChannel = await client.channels.fetch(DISCORD_CHANNEL_ID);
  const mentionRole = channelObj.roleId ? `<@&${channelObj.roleId}>` : '@here';

  try {
    // LIVE
    const liveUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&channelId=${channelId}&type=video&eventType=live&key=${YT_API_KEY}`;
    const liveRes = await fetch(liveUrl);
    const liveData = await liveRes.json();

    if (liveData.items && liveData.items.length > 0) {
      const liveVideo = liveData.items[0];
      const videoId = liveVideo.id.videoId;

      if (!status[channelId]?.liveId || status[channelId].liveId !== videoId) {
        status[channelId] = { ...status[channelId], liveId: videoId };
        saveStatus();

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

        try{
        await discordChannel.send({
          content: `🔴 **${channelObj.name}** sedang LIVE!`,
          embeds: [embed],
          components: [row],
        });
        appendToLog({
        type: 'live',
        channelName: channelObj.name,
        videoId,
        title,
        url: `https://www.youtube.com/watch?v=${videoId}`
        });

        console.log(`✅ Berhasil kirim embed LIVE ${channelObj.name}`);
      }
       catch (err) {
        console.error(`❌ Gagal kirim embed LIVE ${channelObj.name}:`, err);
      }
      }
    }

    // UPCOMING
    const upcomingUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&channelId=${channelId}&type=video&eventType=upcoming&key=${YT_API_KEY}`;
    const upcomingRes = await fetch(upcomingUrl);
    const upcomingData = await upcomingRes.json();

    if (upcomingData.items && upcomingData.items.length > 0) {
      const upcoming = upcomingData.items[0];
      const videoId = upcoming.id.videoId;

      const detailRes = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=liveStreamingDetails&id=${videoId}&key=${YT_API_KEY}`);
      const detailData = await detailRes.json();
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

        await discordChannel.send({
          content: `${mentionRole} 🗓️ Jadwal Live dari **${channelObj.name}**`,
          embeds: [embed],
          components: [row],
        });
        appendToLog({
        type: 'upcoming',
        channelName: channelObj.name,
        videoId,
        title: upcoming.snippet.title,
        url: `https://www.youtube.com/watch?v=${videoId}`
        });

        console.log(`✅ Berhasil kirim embed UPCOMING ${channelObj.name}`);
      }
    }

    // UPLOAD
    const latestUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&channelId=${channelId}&type=video&order=date&maxResults=1&key=${YT_API_KEY}`;
    const latestRes = await fetch(latestUrl);
    const latestData = await latestRes.json();

    if (latestData.items && latestData.items.length > 0) {
      const latest = latestData.items[0];
      const videoId = latest.id.videoId;
      const isLiveType = latest.snippet.liveBroadcastContent !== 'none';

      if (!isLiveType && (!status[channelId]?.latestUploadId || status[channelId].latestUploadId !== videoId)) {
        status[channelId] = { ...status[channelId], latestUploadId: videoId };
        saveStatus();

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

        await discordChannel.send({
          content: `🆕 Upload baru dari **${channelObj.name}**`,
          embeds: [embed],
          components: [row],
        });
        appendToLog({
        type: 'upload',
        channelName: channelObj.name,
        videoId,
        title: latest.snippet.title,
        url: `https://www.youtube.com/watch?v=${videoId}`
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

