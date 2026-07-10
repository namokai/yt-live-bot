jest.mock('fs');

const fs = require('fs');
const command = require('../commands/logs');

function makeInteraction({ admin = true, kategori = null } = {}) {
  return {
    memberPermissions: { has: jest.fn().mockReturnValue(admin) },
    options: { getString: jest.fn().mockReturnValue(kategori) },
    reply: jest.fn(),
  };
}

describe('commands/logs', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('has the expected slash command metadata', () => {
    expect(command.data.name).toBe('logs');
    expect(typeof command.execute).toBe('function');
  });

  test('rejects non-admin users with an ephemeral message', async () => {
    const interaction = makeInteraction({ admin: false });

    await command.execute(interaction);

    expect(interaction.memberPermissions.has).toHaveBeenCalledWith('Administrator');
    expect(interaction.reply).toHaveBeenCalledWith(
      expect.objectContaining({ ephemeral: true })
    );
  });

  test('replies when there is no log file for today', async () => {
    fs.existsSync.mockReturnValue(false);
    const interaction = makeInteraction();

    await command.execute(interaction);

    expect(interaction.reply).toHaveBeenCalledWith('📭 Tidak ada log untuk hari ini.');
  });

  test('previews all logs when no category filter is given', async () => {
    fs.existsSync.mockReturnValue(true);
    fs.readFileSync.mockReturnValue(JSON.stringify([
      { type: 'live', channelName: 'A', title: 'T1' },
      { type: 'upload', channelName: 'B', title: 'T2' },
    ]));
    const interaction = makeInteraction();

    await command.execute(interaction);

    const reply = interaction.reply.mock.calls[0][0];
    expect(reply).toContain('[LIVE] A – T1');
    expect(reply).toContain('[UPLOAD] B – T2');
  });

  test('filters logs by the requested category', async () => {
    fs.existsSync.mockReturnValue(true);
    fs.readFileSync.mockReturnValue(JSON.stringify([
      { type: 'live', channelName: 'A', title: 'T1' },
      { type: 'upload', channelName: 'B', title: 'T2' },
    ]));
    const interaction = makeInteraction({ kategori: 'live' });

    await command.execute(interaction);

    const reply = interaction.reply.mock.calls[0][0];
    expect(reply).toContain('[LIVE] A – T1');
    expect(reply).not.toContain('[UPLOAD] B – T2');
  });

  test('reports when no logs match the requested category', async () => {
    fs.existsSync.mockReturnValue(true);
    fs.readFileSync.mockReturnValue(JSON.stringify([
      { type: 'live', channelName: 'A', title: 'T1' },
    ]));
    const interaction = makeInteraction({ kategori: 'upload' });

    await command.execute(interaction);

    expect(interaction.reply).toHaveBeenCalledWith(
      expect.stringContaining('Tidak ditemukan log dengan kategori "upload"')
    );
  });

  test('limits the preview to the first 10 entries', async () => {
    const many = Array.from({ length: 15 }, (_, i) => ({
      type: 'live', channelName: `C${i}`, title: `T${i}`,
    }));
    fs.existsSync.mockReturnValue(true);
    fs.readFileSync.mockReturnValue(JSON.stringify(many));
    const interaction = makeInteraction();

    await command.execute(interaction);

    const reply = interaction.reply.mock.calls[0][0];
    expect(reply.split('\n').filter(l => l.startsWith('•'))).toHaveLength(10);
  });
});
