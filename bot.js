const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require("@whiskeysockets/baileys");
const pino = require("pino");
const config = require("./config");

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState(config.SESSION_DIR);
  const sock = makeWASocket({
    auth: state,
    logger: pino({ level: "silent" }),
    printQRInTerminal: true,
    browser: ["TYPING-TECH", "Chrome", "1.0.0"]
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", ({ connection, lastDisconnect }) => {
    if (connection === "open") console.log("TYPING-TECH WhatsApp bot connected.");
    if (connection === "close") {
      const code = lastDisconnect?.error?.output?.statusCode;
      if (code !== DisconnectReason.loggedOut) startBot();
      else console.log("Logged out. Remove the session folder and pair again if this is your account.");
    }
  });

  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return;
    for (const msg of messages) {
      if (!msg.message || msg.key.fromMe) continue;

      const jid = msg.key.remoteJid;
      if (!jid || jid.endsWith("@g.us") && !config.ALLOW_GROUP_COMMANDS) continue;

      const body =
        msg.message.conversation ||
        msg.message.extendedTextMessage?.text ||
        "";
      const prefix = config.PREFIX;
      if (!body.startsWith(prefix)) continue;

      const [command] = body.slice(prefix.length).trim().toLowerCase().split(/\s+/);
      let reply;

      switch (command) {
        case "menu":
        case "help":
          reply = `*${config.BOT_NAME}*\n\n${prefix}menu - Show commands\n${prefix}ping - Check bot status\n${prefix}help - Show help`;
          break;
        case "ping":
          reply = "Pong! TYPING-TECH is online.";
          break;
        default:
          reply = `Unknown command. Send ${prefix}menu for help.`;
      }

      await sock.sendMessage(jid, { text: reply });
    }
  });
}

startBot().catch(err => {
  console.error("Bot startup error:", err);
  process.exit(1);
});
