// Entry of the `chile-utils` binary: runs the command and sets the exit code.
import { version } from '../package.json';
import { run } from './run';

const out = run(process.argv.slice(2), version);
if (out.stdout) process.stdout.write(out.stdout);
if (out.stderr) process.stderr.write(out.stderr);
process.exitCode = out.code;
