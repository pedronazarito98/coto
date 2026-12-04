import { describe, expect, it } from 'vitest'
import {
  matchWorkItemTrigger,
  splitWorkItemReferences,
  workItemReferenceToken
} from './native-chat-work-item-reference'

describe('work-item reference token', () => {
  it('round-trips through the text the agent receives, whatever the title holds', () => {
    const token = workItemReferenceToken({
      kind: 'pr',
      number: 42,
      title: 'Fix [auth] flow\nfor (SSO)',
      url: 'https://github.com/acme/app/pull/42?x=(y) z'
    })
    expect(token).toBe(
      '[PR #42: Fix auth flow for (SSO)](https://github.com/acme/app/pull/42?x=%28y%29%20z)'
    )
    expect(splitWorkItemReferences(`see ${token} please`)).toEqual([
      'see ',
      {
        kind: 'pr',
        number: 42,
        title: 'Fix auth flow for (SSO)',
        url: 'https://github.com/acme/app/pull/42?x=%28y%29%20z',
        token
      },
      ' please'
    ])
  })

  it('refuses links that are not http(s)', () => {
    expect(
      workItemReferenceToken({ kind: 'issue', number: 1, title: 'x', url: 'javascript:alert(1)' })
    ).toBeNull()
  })

  it('opens only on a # that starts a word', () => {
    expect(matchWorkItemTrigger('look at #12')).toEqual({ start: 8, query: '12' })
    expect(matchWorkItemTrigger('see #')).toEqual({ start: 4, query: '' })
    expect(matchWorkItemTrigger('#1')).toEqual({ start: 0, query: '1' })
    // A line-leading bare `#` is a heading or comment until a character follows it.
    expect(matchWorkItemTrigger('#')).toBeNull()
    expect(matchWorkItemTrigger('text\n  #')).toBeNull()
    expect(matchWorkItemTrigger('in C#')).toBeNull()
    expect(matchWorkItemTrigger('# heading')).toBeNull()
  })
})
