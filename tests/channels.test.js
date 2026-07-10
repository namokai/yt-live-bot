const { youtubeChannels } = require('../utils/channels');

describe('utils/channels', () => {
  test('exports a non-empty array', () => {
    expect(Array.isArray(youtubeChannels)).toBe(true);
    expect(youtubeChannels.length).toBeGreaterThan(0);
  });

  test('every channel has a non-empty id and name', () => {
    for (const channel of youtubeChannels) {
      expect(typeof channel.id).toBe('string');
      expect(channel.id.length).toBeGreaterThan(0);
      expect(typeof channel.name).toBe('string');
      expect(channel.name.length).toBeGreaterThan(0);
    }
  });

  test('all channel ids are unique', () => {
    const ids = youtubeChannels.map(c => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test('channel ids match the YouTube channel id format', () => {
    for (const channel of youtubeChannels) {
      expect(channel.id).toMatch(/^UC[\w-]{22}$/);
    }
  });
});
