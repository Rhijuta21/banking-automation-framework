import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const execFileAsync = promisify(execFile);

const CONTAINER = process.env.PARABANK_CONTAINER ?? 'banking-qa-parabank';
const HSQLDB_JAR = '/usr/local/tomcat/webapps/parabank/WEB-INF/lib/hsqldb-2.7.4.jar';
const RUNNER_IN_CONTAINER = '/tmp/SqlRunner.class';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let prepared: Promise<void> | null = null;

/**
 * Compiles SqlRunner.java (plain JDK, no classpath needed) and copies the
 * resulting .class into the already-running ParaBank container, then runs
 * every query through `docker exec ... java -cp <container's own hsqldb
 * jar>`. This mirrors the ecommerce project's "run it through the
 * container, not a host-side client" db.ts pattern (there: the Bagisto
 * image's MySQL user is only granted for localhost as seen *inside* the
 * container; here: it avoids depending on a host-machine Maven cache for
 * the HSQLDB driver jar -- ParaBank's own WAR already bundles one).
 */
function prepare(): Promise<void> {
  if (!prepared) {
    prepared = (async () => {
      await execFileAsync('javac', [path.join(__dirname, 'SqlRunner.java'), '-d', __dirname]);
      await execFileAsync('docker', ['cp', path.join(__dirname, 'SqlRunner.class'), `${CONTAINER}:${RUNNER_IN_CONTAINER}`]);
    })();
  }
  return prepared;
}

export async function query(sql: string): Promise<string[][]> {
  await prepare();

  const { stdout } = await execFileAsync('docker', [
    'exec', CONTAINER,
    'java', '-cp', `/tmp:${HSQLDB_JAR}`, 'SqlRunner', sql,
  ]);

  return stdout
    .split('\n')
    .filter((line) => line.length > 0)
    .map((line) => line.split('\t'));
}

export async function getAccountBalance(accountId: string): Promise<number> {
  const rows = await query(`SELECT balance FROM account WHERE id = ${Number(accountId)}`);
  return Number(rows[0]?.[0] ?? NaN);
}

export async function getTransactionCount(accountId: string): Promise<number> {
  const rows = await query(`SELECT COUNT(*) FROM transaction WHERE account_id = ${Number(accountId)}`);
  return Number(rows[0]?.[0] ?? 0);
}

export async function getCustomerIdByUsername(username: string): Promise<number | null> {
  const rows = await query(`SELECT id FROM customer WHERE username = '${escapeSql(username)}'`);
  return rows[0]?.[0] ? Number(rows[0][0]) : null;
}

export async function accountExists(accountId: string): Promise<boolean> {
  const rows = await query(`SELECT COUNT(*) FROM account WHERE id = ${Number(accountId)}`);
  return Number(rows[0]?.[0] ?? 0) > 0;
}

export async function getTransactionDescriptions(accountId: string): Promise<string[]> {
  const rows = await query(
    `SELECT description FROM transaction WHERE account_id = ${Number(accountId)} ORDER BY id`);
  return rows.map((r) => r[0]);
}

function escapeSql(value: string): string {
  return value.replace(/'/g, "''");
}
