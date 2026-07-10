jest.mock('fs');

const fs = require('fs');
const path = require('path');
const { appendToLog } = require('../utils/logger');

const logDir = path.join(__dirname, '..', 'logs');

function currentLogFile() {
  const date = new Date().toISOString().split('T')[0];
  return path.join(logDir, `log-${date}.json`);
}

describe('utils/logger appendToLog', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    console.error.mockRestore();
  });

  test('creates the logs directory when it does not exist', () => {
    fs.existsSync.mockReturnValue(false);

    appendToLog({ type: 'live', channelName: 'A', title: 'T' });

    expect(fs.mkdirSync).toHaveBeenCalledWith(logDir, { recursive: true });
  });

  test('does not recreate the logs directory when it already exists', () => {
    fs.existsSync.mockReturnValue(true);
    fs.readFileSync.mockReturnValue('[]');

    appendToLog({ type: 'live', channelName: 'A', title: 'T' });

    expect(fs.mkdirSync).not.toHaveBeenCalled();
  });

  test('writes an entry with a timestamp merged with the given fields', () => {
    fs.existsSync.mockReturnValue(false);

    appendToLog({ type: 'upload', channelName: 'Chan', title: 'Video' });

    expect(fs.writeFileSync).toHaveBeenCalledTimes(1);
    const [file, contents] = fs.writeFileSync.mock.calls[0];
    expect(file).toBe(currentLogFile());
    const written = JSON.parse(contents);
    expect(written).toHaveLength(1);
    expect(written[0]).toMatchObject({ type: 'upload', channelName: 'Chan', title: 'Video' });
    expect(typeof written[0].timestamp).toBe('string');
  });

  test('appends to existing logs instead of overwriting them', () => {
    fs.existsSync.mockReturnValue(true);
    fs.readFileSync.mockReturnValue(JSON.stringify([{ type: 'old', timestamp: 'x' }]));

    appendToLog({ type: 'new', channelName: 'C', title: 'T' });

    const written = JSON.parse(fs.writeFileSync.mock.calls[0][1]);
    expect(written).toHaveLength(2);
    expect(written[0].type).toBe('old');
    expect(written[1].type).toBe('new');
  });

  test('recovers from a corrupt log file by starting a new array', () => {
    fs.existsSync.mockReturnValue(true);
    fs.readFileSync.mockReturnValue('not-json{');

    appendToLog({ type: 'live', channelName: 'C', title: 'T' });

    expect(console.error).toHaveBeenCalled();
    const written = JSON.parse(fs.writeFileSync.mock.calls[0][1]);
    expect(written).toHaveLength(1);
    expect(written[0].type).toBe('live');
  });
});
