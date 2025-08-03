const { REST, Routes } = require('discord.js');
const fs = require('fs');
const path = require('path'); // ✅ Tambahkan ini
require('dotenv').config();

const commands = [];
const commandsPath = path.join(__dirname, 'commands'); // path ke folder commands
const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));

for (const file of commandFiles) {
  const filePath = path.join(commandsPath, file);
  const command = require(filePath);
  if ('data' in command && 'execute' in command) {
    commands.push(command.data.toJSON());
  } else {
    console.warn(`[WARNING] Command di ${filePath} tidak memiliki "data" atau "execute".`);
  }
}

const rest = new REST({ version: '10' }).setToken(process.env.BOT_TOKEN);

(async () => {
  try {
    console.log('🔄 Sedang mendaftarkan slash commands...');
    await rest.put(
      Routes.applicationCommands(process.env.CLIENT_ID),
      { body: commands },
    );
    console.log('✅ Slash commands berhasil didaftarkan!');
  } catch (error) {
    console.error('❌ Gagal mendaftarkan slash commands:', error);
  }
})();
