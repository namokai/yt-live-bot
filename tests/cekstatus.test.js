jest.mock('fs');

const fs = require('fs');
const command = require('../commands/cekstatus');
const { youtubeChannels } = require('../utils/channels');

function makeInteraction() {
  return { reply: jest.fn() };
}

describe('commands/cekstatus', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('has the expected slash command metadata', () => {
    expect(command.data.name).toBe('cekstatus');
    expect(typeof command.execute).toBe('function');
  });

  test('replies with a warning when status.json is missing', async () => {
    fs.existsSync.mockReturnValue(false);
    const interaction = makeInteraction();

    await command.execute(interaction);

    expect(interaction.reply).toHaveBeenCalledWith('⚠️ Status belum tersedia.');
  });

  test('replies that nobody is live when no channel has a liveId', async () => {
    fs.existsSync.mockReturnValue(true);
    fs.readFileSync.mockReturnValue(JSON.stringify({ someChannel: { scheduledId: 'x' } }));
    const interaction = makeInteraction();

    await command.execute(interaction);

    expect(interaction.reply).toHaveBeenCalledWith('📭 Tidak ada channel yang sedang live saat ini.');
  });

  test('lists live channels using the known channel name', async () => {
    const known = youtubeChannels[0];
    fs.existsSync.mockReturnValue(true);
    fs.readFileSync.mockReturnValue(JSON.stringify({ [known.id]: { liveId: 'vid123' } }));
    const interaction = makeInteraction();

    await command.execute(interaction);

    const reply = interaction.reply.mock.calls[0][0];
    expect(reply).toContain(known.name);
    expect(reply).toContain('https://www.youtube.com/watch?v=vid123');
  });

  test('falls back to "Unknown Channel" for ids not in the channel list', async () => {
    fs.existsSync.mockReturnValue(true);
    fs.readFileSync.mockReturnValue(JSON.stringify({ 'NOT_A_REAL_ID': { liveId: 'abc' } }));
    const interaction = makeInteraction();

    await command.execute(interaction);

    expect(interaction.reply.mock.calls[0][0]).toContain('Unknown Channel');
  });
});
