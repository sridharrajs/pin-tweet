const fs = require('node:fs');
const { assertAll } = require('./assert-env');

const services = ['pinboard', 'telegram'];
const env = { ...process.env };

describe('assertAll()', () => {
  beforeEach(() => {
    jest.spyOn(fs, 'existsSync').mockReturnValue(true);
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'trace').mockImplementation(() => {});
    jest.spyOn(process, 'exit').mockImplementation(() => {
      throw new Error('exited');
    });
  });

  afterEach(() => {
    process.env = { ...env };
    jest.restoreAllMocks();
  });

  it('should continue when everything is set', () => {
    expect(() => assertAll({ dotenv: {}, services })).not.toThrow();
  });

  it('should stop when .env is missing', () => {
    expect(() => assertAll({ dotenv: { error: new Error('ENOENT') }, services })).toThrow('exited');
    expect(console.trace.mock.calls[0][0]).toContain('.env file is missing');
  });

  it('should stop when rules.json is missing', () => {
    fs.existsSync.mockReturnValue(false);
    expect(() => assertAll({ dotenv: {}, services })).toThrow('exited');
    expect(console.log.mock.calls[0][0]).toContain('Rules are not defined');
  });

  it.each(['PINBOARD_API_TOKEN', 'TELEGRAM_BOT_TOKEN', 'TELEGRAM_USER_NAME'])(
    'should stop and name %s when it is missing',
    (name) => {
      delete process.env[name];
      expect(() => assertAll({ dotenv: {}, services })).toThrow('exited');
      expect(console.log.mock.calls[0][0]).toContain(name);
    },
  );
});
