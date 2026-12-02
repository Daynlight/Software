const { jest: config } = require('./package.json');

const { globalSetup, ...unitConfig } = config;

module.exports = unitConfig;