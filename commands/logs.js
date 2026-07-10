const fs = require('fs');
const path = require('path');
const { SlashCommandBuilder } = require('discord.js');
const { readJsonSafe } = require('../utils/jsonFile');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('logs')
    .setDescription('Menampilkan log notifikasi')
    .addStringOption(option =>
      option.setName('kategori')
        .setDescription('Filter kategori: live, upcoming, upload')
        .setRequired(false)
    ),

  async execute(interaction) {
    if (!interaction.memberPermissions.has('Administrator')) {
      return interaction.reply({ content: '❌ Hanya admin yang dapat menggunakan command ini.', ephemeral: true });
    }

    const kategori = interaction.options.getString('kategori');
    const today = new Date().toISOString().split('T')[0];
    const logPath = path.join(__dirname, `../logs/log-${today}.json`);

    if (!fs.existsSync(logPath)) {
      return interaction.reply('📭 Tidak ada log untuk hari ini.');
    }

    const logs = readJsonSafe(logPath, []);
    const filtered = kategori ? logs.filter(log => log.type === kategori) : logs;

    if (filtered.length === 0) {
      return interaction.reply(`📭 Tidak ditemukan log dengan kategori "${kategori}".`);
    }

    const preview = filtered
      .slice(0, 10)
      .map(log => `• [${log.type.toUpperCase()}] ${log.channelName} – ${log.title}`)
      .join('\n');

    return interaction.reply(`📋 **Log Hari Ini:**\n${preview}`);
  },
};
