import { describe, expect, it } from 'vitest';
import { renderActionHelp, renderCommandHelp, renderGlobalHelp } from '../../../src/cli/help.js';
import { loadCommandsSpec } from '../../../src/cli/spec-loader.js';

const spec = loadCommandsSpec('tests/fixtures/commands.valid.yaml');

describe('renderGlobalHelp', () => {
  it('matches the expected format', () => {
    expect(renderGlobalHelp(spec)).toMatchSnapshot();
  });
});

describe('renderCommandHelp', () => {
  it('matches the expected format for users', () => {
    expect(renderCommandHelp(spec, 'users')).toMatchSnapshot();
  });

  it('matches the expected format for applications', () => {
    expect(renderCommandHelp(spec, 'applications')).toMatchSnapshot();
  });
});

describe('renderActionHelp', () => {
  it('matches the expected format for users read', () => {
    expect(renderActionHelp(spec, 'users', 'read')).toMatchSnapshot();
  });

  it('matches the expected format for users delete', () => {
    expect(renderActionHelp(spec, 'users', 'delete')).toMatchSnapshot();
  });
});
