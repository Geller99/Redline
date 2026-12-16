Here's a complete example:

type Notification =
    | { kind: "email"; address: string }
    | { kind: "sms"; phone: string };

function sendNotification(notification: Notification): void {
    switch (notification.kind) {
        case "email":
            console.log(`Email sent to ${notification.address}`);
            break;

        case "sms":
            console.log(`SMS sent to ${notification.phone}`);
            break;

        default:
            const unhandled: never = notification;
            throw new Error(`Unsupported notification: ${unhandled}`);
    }
}
By the time TypeScript reaches default, every possible notification type has been handled. Therefore, notification is narrowed to never.

Now add this to the union:
| { kind: "push"; deviceID: string }

This line immediately produces a compile-time error:
const unhandled: never = notification;

Because a push notification can still reach that line, it is no longer impossible.
That's exhaustiveness checking. You're making TypeScript enforce that every variant has been handled.

so a coding safeguard?
Exactly. A compile-time safeguard.
- never catches an unhandled type before the code runs.
- throw catches an unexpected value while the code runs.
One protects you during development; the other protects you during execution.