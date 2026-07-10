const fs = require('fs');
const path = require('path');
const { SlashCommandBuilder } = require('discord.js');
const { youtubeChannels } = require('../utils/channels'); // ⬅️ ini penting

module.exports = {
  data: new SlashCommandBuilder()
    .setName('cekstatus')
    .setDescription('Menampilkan siapa saja yang sedang live sekarang'),

  async execute(interaction) {
    const statusPath = path.join(__dirname, '../status.json');
    if (!fs.existsSync(statusPath)) {
      return interaction.reply('⚠️ Status belum tersedia.');
    }

    let status;
    try {
      status = JSON.parse(fs.readFileSync(statusPath));
    } catch (err) {
      console.error('❌ Gagal membaca status.json:', err.message);
      return interaction.reply('⚠️ Gagal membaca status. Coba lagi nanti.');
    }

    const liveList = Object.entries(status)
      .filter(([_, data]) => data.liveId)
      .map(([channelId, data]) => {
        const channelInfo = youtubeChannels.find(c => c.id === channelId);
        const name = channelInfo ? channelInfo.name : 'Unknown Channel';
        return `🔴 **${name}**: https://www.youtube.com/watch?v=${data.liveId}`;
      });

    if (liveList.length === 0) {
      return interaction.reply('📭 Tidak ada channel yang sedang live saat ini.');
    }

    return interaction.reply(`📡 **Channel yang sedang LIVE:**\n${liveList.join('\n')}`);
  }
};
