import { execFile } from 'child_process';
import * as bcrypt from 'bcrypt';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { promisify } from 'util';
import { DataSource } from 'typeorm';
import { databaseOptions } from '@/database/database.options';

const run = promisify(execFile);
const script = (name: string) => path.join(__dirname, '..', 'scripts', name);

describe('admin recovery scripts', () => {
  let workDir: string;
  let dataSource: DataSource;

  beforeEach(async () => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'guardian-scripts-'));
    dataSource = await new DataSource(
      databaseOptions(path.join(workDir, 'plex-guard.db')),
    ).initialize();
    await dataSource.query(
      `INSERT INTO admin_users (id, username, email, passwordHash) VALUES ('1', 'admin', 'admin@example.com', 'old')`,
    );
  });

  afterEach(async () => {
    await dataSource.destroy();
    fs.rmSync(workDir, { recursive: true, force: true });
  });

  const node = (name: string, ...args: string[]) =>
    run(process.execPath, [script(name), ...args], { cwd: workDir });

  it('lists admins', async () => {
    const { stdout } = await node('list-admins.js');

    expect(stdout).toContain('Found 1 admin user(s)');
    expect(stdout).toContain('admin@example.com');
  });

  it('resets a password', async () => {
    const { stdout } = await node(
      'update-admin.js',
      'admin',
      'Sup3r-Secret-Pass',
    );

    const [{ passwordHash }] = await dataSource.query<
      { passwordHash: string }[]
    >('SELECT passwordHash FROM admin_users');
    expect(stdout).toContain('Rows affected: 1');
    expect(await bcrypt.compare('Sup3r-Secret-Pass', passwordHash)).toBe(true);
  });

  it('fails for an unknown user', async () => {
    await expect(
      node('update-admin.js', 'nobody', 'Sup3r-Secret-Pass'),
    ).rejects.toMatchObject({ code: 1 });
  });

  it('disables the captcha', async () => {
    await dataSource.query(
      `INSERT INTO app_settings (key, value) VALUES ('CLOUDFLARE_TURNSTILE_SITE_KEY', 'site')`,
    );

    await node('disable-captcha.js');

    const [{ value }] = await dataSource.query<{ value: string }[]>(
      `SELECT value FROM app_settings WHERE key = 'CLOUDFLARE_TURNSTILE_SITE_KEY'`,
    );
    expect(value).toBe('');
  });
});
