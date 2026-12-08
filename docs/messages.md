# Direct messages

Private one-to-one chats between BU students, at `/messages`.

## Where to start a chat

- **New message** on the Messages page: pick a friend, or type someone's @username and press Find
  (with no chats yet, your friends are listed right away)
- **Message** next to each friend in Plans → Friends
- **Message** next to Comment on someone else's post
- **Message** on anyone's profile card (tap their photo or name)
- Messages in the left menu (big screens) or the paper-plane icon at the top
  (phones), with the number of unread messages

## How it works

- Only the two people in a conversation can read it. Messages can't be edited.
- Opening a conversation marks it read; the sender sees **Seen** under their
  last message.
- New messages show up within a few seconds while the conversation is open
  (the page checks every 4 seconds while the tab is visible). The unread count
  in the menu checks every 30 seconds.
- **Block** stops messages both ways. The other person isn't told; their send
  just fails. Unblock any time from the same conversation.
- Spam brakes: 20 messages a minute, and new conversations with at most 30
  different people a day.
- Enter sends, Shift+Enter is a new line. Enter never sends in the middle of
  typing a Korean word.

## Database

`supabase/migrations/20261207020000_direct_messages.sql` adds:

- `direct_messages` (sender, recipient, body up to 2,000 characters, read time)
- `dm_blocks`
- `dm_conversations()` for the inbox, `dm_mark_read()`, `dm_name()` and
  `dm_blocked_with()` helpers

To look into a problem, use **Supabase > Table Editor > direct_messages**. Treat
it like anyone's private messages: only open it when someone reports abuse.

## Not included yet

- Email or phone notifications for new messages
- Reporting a message (blocking is available)
- Group chats
