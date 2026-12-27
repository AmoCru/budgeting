const originalPublicPath = process.env.PUBLIC_PATH;

process.env.PUBLIC_PATH = '/budgeting/';
const config = require('../webpack.config.prod');

if (originalPublicPath === undefined) {
  delete process.env.PUBLIC_PATH;
} else {
  process.env.PUBLIC_PATH = originalPublicPath;
}

describe('webpack production config', () => {
  it('uses PUBLIC_PATH for production assets', () => {
    expect(config.output.publicPath).toBe('/budgeting/');
  });
});
