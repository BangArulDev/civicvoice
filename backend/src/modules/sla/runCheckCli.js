const pool = require('../../db/pool');
const slaService = require('./service');

async function main() {
  try {
    const result = await slaService.runSlaCheck(new Date());
    console.log(
      `[SLA CHECK] Selesai: warned=${result.warned}, breached=${result.breached}`
    );
  } catch (err) {
    console.error('[SLA CHECK ERROR]', err);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  main();
}

module.exports = main;
