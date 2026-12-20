const { connToIp, kickReason } = require("../utils");

const DUPLICATE_AUTH_REASON = "Esta autenticação já está na sala";
const IP_LIMIT_REASON = "Limite de 2 jogadores por IP atingido";
const AD_NICK_REASON = "Propaganda";

/** Nick de propaganda: haxball.app, com espaço, ponto ou símbolo no meio. */
function isHaxballAdNick(name) {
  const letters = String(name || "").toLowerCase().replace(/[^a-z]/g, "");
  return letters.includes("haxballapp");
}

/** @returns {object[]} jogadores antigos com a mesma auth */
function duplicateAuthPlayers(players, player) {
  if (!player?.auth) return [];
  return players.filter((p) => p.id !== player.id && p.id !== 0 && p.auth === player.auth);
}

/** @returns {object[]} jogadores com o mesmo IP (inclui o novo) */
function sameIpPlayers(players, player) {
  const ip = connToIp(player?.conn);
  if (!ip) return [];
  return players.filter((p) => p.id !== 0 && connToIp(p.conn) === ip);
}

/** @returns {{ action: "duplicate"|"ok", reason?: string }} */
function evaluateJoin(players, player) {
  if (duplicateAuthPlayers(players, player).length) {
    return { action: "duplicate", reason: DUPLICATE_AUTH_REASON };
  }
  if (sameIpPlayers(players, player).length > 2) {
    return { action: "duplicate", reason: IP_LIMIT_REASON };
  }
  return { action: "ok" };
}

/** @returns {"duplicate"|"ok"} */
function applyJoinGuards(room, player, identify = (p) => p, onReject = null) {
  if (isHaxballAdNick(player?.name)) {
    if (typeof onReject === "function") onReject({ action: "ad", reason: AD_NICK_REASON });
    try {
      room.kickPlayer(player.id, kickReason(AD_NICK_REASON), true);
    } catch {
      /* já saiu */
    }
    return "ad";
  }
  const players = room.getPlayerList().map((p) => identify(p) || p);
  const result = evaluateJoin(players, player);
  if (result.action === "duplicate") {
    if (typeof onReject === "function") onReject(result);
    room.kickPlayer(player.id, kickReason(result.reason), false);
    return "duplicate";
  }
  return "ok";
}

module.exports = {
  duplicateAuthPlayers,
  sameIpPlayers,
  evaluateJoin,
  applyJoinGuards,
  isHaxballAdNick,
};
