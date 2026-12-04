import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { autoPullDefaultBranch } from './default-branch-auto-pull'

// Data-loss boundary: every unsafe checkout must be left byte-for-byte as it was.
describe('autoPullDefaultBranch', () => {
  const roots: string[] = []
  afterEach(() => {
    for (const root of roots.splice(0)) {
      rmSync(root, { recursive: true, force: true })
    }
  })

  /** A clone on main, one commit behind origin/main. */
  function cloneBehindOrigin() {
    const root = mkdtempSync(join(tmpdir(), 'coto-auto-pull-'))
    roots.push(root)
    const remote = join(root, 'remote.git')
    const seed = join(root, 'seed')
    const repo = join(root, 'repo')
    const run = (cwd: string, ...args: string[]) =>
      execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    const commit = (cwd: string, file: string, text: string) => {
      writeFileSync(join(cwd, file), text)
      run(cwd, 'add', file)
      run(
        cwd,
        '-c',
        'user.name=T',
        '-c',
        'user.email=t@t',
        '-c',
        'commit.gpgSign=false',
        'commit',
        '-qm',
        file
      )
    }
    execFileSync('git', ['init', '-q', '--bare', '-b', 'main', remote])
    execFileSync('git', ['init', '-q', '-b', 'main', seed])
    commit(seed, 'a.txt', 'a')
    run(seed, 'remote', 'add', 'origin', remote)
    run(seed, 'push', '-q', 'origin', 'main')
    execFileSync('git', ['clone', '-q', remote, repo])
    commit(seed, 'b.txt', 'b')
    run(seed, 'push', '-q', 'origin', 'main')
    run(repo, 'fetch', '-q', 'origin')
    const head = () => run(repo, 'rev-parse', 'HEAD').trim()
    return { repo, run: (...args: string[]) => run(repo, ...args), commit, head }
  }

  it('fast-forwards a clean default-branch checkout', async () => {
    const { repo, head, run } = cloneBehindOrigin()
    const result = await autoPullDefaultBranch(repo, { fetch: true })
    expect(result).toMatchObject({ status: 'pulled', branch: 'main', commits: 1 })
    expect(head()).toBe(run('rev-parse', 'origin/main').trim())
  })

  it.each([
    [
      'uncommitted changes',
      'uncommitted_changes',
      (r: ReturnType<typeof cloneBehindOrigin>) => writeFileSync(join(r.repo, 'a.txt'), 'edited')
    ],
    [
      'untracked files',
      'uncommitted_changes',
      (r: ReturnType<typeof cloneBehindOrigin>) => writeFileSync(join(r.repo, 'new.txt'), 'new')
    ],
    [
      'a local commit',
      'local_commits',
      (r: ReturnType<typeof cloneBehindOrigin>) => r.commit(r.repo, 'local.txt', 'local')
    ],
    [
      'another branch',
      'not_default_branch',
      (r: ReturnType<typeof cloneBehindOrigin>) =>
        r.run('checkout', '-q', '-b', 'feature', '--track', 'origin/main')
    ],
    [
      'no upstream',
      'no_upstream',
      (r: ReturnType<typeof cloneBehindOrigin>) => r.run('branch', '--unset-upstream')
    ],
    [
      'a merge in progress',
      'operation_in_progress',
      (r: ReturnType<typeof cloneBehindOrigin>) =>
        writeFileSync(join(r.repo, '.git', 'MERGE_HEAD'), `${r.head()}\n`)
    ]
  ])('leaves a checkout with %s untouched', async (_label, reason, arrange) => {
    const fixture = cloneBehindOrigin()
    arrange(fixture)
    const before = fixture.head()
    const status = fixture.run('status', '--porcelain', '--untracked-files=all')
    const result = await autoPullDefaultBranch(fixture.repo, { fetch: true })
    expect(result).toMatchObject({ status: 'skipped', reason })
    expect(fixture.head()).toBe(before)
    expect(fixture.run('status', '--porcelain', '--untracked-files=all')).toBe(status)
  })

  it('never overwrites a local ignored file that upstream starts tracking', async () => {
    const root = mkdtempSync(join(tmpdir(), 'coto-auto-pull-ignored-'))
    roots.push(root)
    const run = (cwd: string, ...args: string[]) =>
      execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@t', ...args], {
        cwd,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe']
      })
    const remote = join(root, 'remote.git')
    const seed = join(root, 'seed')
    const repo = join(root, 'repo')
    execFileSync('git', ['init', '-q', '--bare', '-b', 'main', remote])
    execFileSync('git', ['init', '-q', '-b', 'main', seed])
    writeFileSync(join(seed, '.gitignore'), '.env\n')
    run(seed, 'add', '.gitignore')
    run(seed, 'commit', '-qm', 'ignore env')
    run(seed, 'remote', 'add', 'origin', remote)
    run(seed, 'push', '-q', 'origin', 'main')
    execFileSync('git', ['clone', '-q', remote, repo])
    writeFileSync(join(repo, '.env'), 'LOCAL_SECRET=1\n')
    writeFileSync(join(seed, '.env'), 'UPSTREAM=1\n')
    run(seed, 'add', '-f', '.env')
    run(seed, 'commit', '-qm', 'track env')
    run(seed, 'push', '-q', 'origin', 'main')
    const before = run(repo, 'rev-parse', 'HEAD')

    const result = await autoPullDefaultBranch(repo, { fetch: true })

    expect(result).toMatchObject({ status: 'skipped', reason: 'ignored_files_in_the_way' })
    expect(readFileSync(join(repo, '.env'), 'utf8')).toBe('LOCAL_SECRET=1\n')
    expect(run(repo, 'rev-parse', 'HEAD')).toBe(before)
  })

  it('ignores a folder that is not a Git repository', async () => {
    const root = mkdtempSync(join(tmpdir(), 'coto-auto-pull-folder-'))
    roots.push(root)
    expect(await autoPullDefaultBranch(root, { fetch: true })).toEqual({
      status: 'skipped',
      reason: 'not_git_repo'
    })
  })
})
