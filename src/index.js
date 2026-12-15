'use strict';

const { NanoApp } = require('./app');
const http = require('../packages/nano-http/http');
const jwt = require('../packages/nano-jwt/jwt');
const rateLimit = require('../packages/nano-rate-limit/src/limiter');
const schema = require('../packages/nanoschema/index');
const kv = require('../packages/nanokv/index');
const pool = require('../packages/nano-pool/pool');
const queue = require('../packages/nano-queue/queue');
const saga = require('../packages/nano-saga/saga');
const state = require('../packages/nano-state/state');

module.exports = {
  NanoApp,
  ...http,
  ...jwt,
  ...rateLimit,
  ...schema,
  ...kv,
  ...pool,
  ...queue,
  ...saga,
  ...state,
  modules: {
    http,
    jwt,
    rateLimit,
    schema,
    kv,
    pool,
    queue,
    saga,
    state,
  },
};
