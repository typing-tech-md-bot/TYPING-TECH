'use strict';
// Launcher. Runs the bot (bot.js) under a small supervisor so it can restart itself after an auto-update
// without going offline or asking anyone to pair again. Set WK_NO_SUPERVISOR=1 to run bot.js directly.
if (process.env.WK_CHILD || process.env.WK_NO_SUPERVISOR === '1') require('./bot');
else require('./supervisor').run();
<<'EOF'
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const pino = require('pino');
const config = require('./config');

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState('./session');
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: 'silent' }),
    browser: ['Typing-tech', 'Chrome', '1.0.0']
  });

  sock.ev.on('creds.update', saveCreds);

  if (!sock.authState.creds.registered) {
    setTimeout(async () => {
      try {
        const code = await sock.requestPairingCode(config.ownerNumber);
        console.log('\nPAIRING CODE :', code, '\n');
      } catch (e) {
        console.log('Pairing error:', e.message);
      }
    }, 3000);
  }

  sock.ev.on('connection.update', ({ connection, lastDisconnect }) => {
    if (connection === 'open') console.log(config.botName + ' connected successfully');
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      if (code !== DisconnectReason.loggedOut) startBot();
    }
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message || msg.key.fromMe) return;

    const from = msg.key.remoteJid;
    const isGroup = from.endsWith('@g.us');
    const sender = msg.key.participant || from;
    const text = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
    if (!text.startsWith(config.prefix)) return;

    const args = text.slice(config.prefix.length).trim().split(/\s+/);
    const command = args.shift().toLowerCase();
    const q = args.join(' ');
    const mentioned = msg.message.extendedTextMessage?.contextInfo?.mentionedJid || [];

    await sock.sendPresenceUpdate('composing', from);
    const reply = (t) => sock.sendMessage(from, { text: t }, { quoted: msg });

    try {
      if (command === 'ping') return reply('Pong! Bot riri kushanda.');
      if (command === 'alive') return reply(config.botName + ' is alive.');
      if (command === 'owner') return reply(`Owner: ${config.ownerName}\nNumber: ${config.ownerNumber}`);
      if (command === 'time') return reply('Nguva: ' + new Date().toLocaleString('en-GB', { timeZone: 'Africa/Harare' }));

      if (command === 'menu') {
        return reply(`*${config.botName}*\n\n` +
          `${config.prefix}ping\n${config.prefix}alive\n${config.prefix}menu\n${config.prefix}owner\n${config.prefix}time\n\n` +
          `*Group*\n${config.prefix}tagall\n${config.prefix}hidetag <message>\n${config.prefix}kick @user\n${config.prefix}promote @user\n${config.prefix}demote @user\n${config.prefix}open\n${config.prefix}close`);
      }

      if (!isGroup && ['tagall','hidetag','kick','promote','demote','open','close'].includes(command)) {
        return reply('Command iyi inoshanda mu group chete.');
      }

      if (command === 'tagall' || command === 'hidetag') {
        const meta = await sock.groupMetadata(from);
        const members = meta.participants.map(p => p.id);
        const txt = command === 'tagall'
          ? (q || 'Tag all') + '\n\n' + members.map(m => '@' + m.split('@')[0]).join('\n')
          : (q || 'Hello everyone');
        return sock.sendMessage(from, { text: txt, mentions: members }, { quoted: msg });
      }

      if (['kick','promote','demote'].includes(command)) {
        if (!mentioned.length) return reply(`Shandisa: ${config.prefix}${command} @user`);
        const action = command === 'kick' ? 'remove' : command;
        await sock.groupParticipantsUpdate(from, mentioned, action);
        return reply(command + ' yapera.');
      }

      if (command === 'open') {
        await sock.groupSettingUpdate(from, 'not_announcement');
        return reply('Group ravhurwa, munhu wese anogona kutumira.');
      }

      if (command === 'close') {
        await sock.groupSettingUpdate(from, 'announcement');
        return reply('Group ravharwa, ma admin chete ndivo vanotumira.');
      }
    } catch (e) {
      return reply('Error: ' + e.message + '\nIva nechokwadi chekuti bot i admin mu group.');
    }
  });
}
startBot();
EOF