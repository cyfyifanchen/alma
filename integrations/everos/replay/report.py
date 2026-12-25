"""Assemble the public readout from one completed synthetic model replay."""
import json
import sys
from pathlib import Path


def read(name):
    return json.loads((folder / (name + '.json')).read_text(encoding='utf-8'))


if __name__ == '__main__':
    folder = Path(sys.argv[1])
    model = read('model')
    full = read('full')
    out = {
        'scenario': 'Synthetic growth review / normal check-in snapshots / isolated local model / no delivery',
        'base': '395ab873e0a037cddbe57c071395e7cd45655111',
        **model,
        'input': full['input'],
        'snapshots': {},
        'reflection': full['reflection'],
        'document': full['document'],
    }
    cases = ['open', 'cancelled', 'restart']
    for key in ['baseline', 'rules', 'basic', 'full']:
        row = read(key)
        if (row['language'] != model['language'] or row['input'] != full['input']
                or set(model['outputs'][key]) != set(cases)):
            raise ValueError('Expected four complete runs of the same history')
        out['snapshots'][key] = {case: row[case] for case in cases}
    print(json.dumps(out, ensure_ascii=False, indent=2))
