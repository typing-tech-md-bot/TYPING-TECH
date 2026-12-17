module.exports = {
  BOT_NAME: process.env.BOT_NAME || "TYPING-TECH",
  PREFIX: process.env.PREFIX || "!",
  SESSION_DIR: process.env.SESSION_DIR || "./session",
  // Group commands are off by default. Enable only in groups where admins approve.
  ALLOW_GROUP_COMMANDS: process.env.ALLOW_GROUP_COMMANDS === "true"
};
