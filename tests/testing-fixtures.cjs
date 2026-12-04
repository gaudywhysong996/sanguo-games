// Isolate combat, routing and UI fixtures from tax accumulation time.
function fundedGame(engine){const s=engine.createGame();for(const c of s.cities)c.money=10000;return s;}
module.exports={fundedGame};
