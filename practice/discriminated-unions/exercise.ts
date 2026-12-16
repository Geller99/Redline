// Lesson: Discriminated Unions & Control Flow Narrowing

// Rule of thumb: If you're modeling distinct variants of the same entity, 
// especially when each variant requires different handling, prefer a discriminated union.
export type CardPayment = {
    amount: number;
    kind: "card";
    last4: string;
}

export type BankTransferPayment = {
    amount: number;
    kind: "bank";
    accountID: string;
}

export type GiftCardPayment = {
    amount: number;
    kind: "gift";
    code: string;
}

//A discriminated union is a union whose members share a property with distinct literal values — in this case, kind
export type Payment = CardPayment | BankTransferPayment | GiftCardPayment;

const processPayment = (payment: Payment): string => {
    // control flow narrowing allows us to safely access properties specific to each payment type
    switch (payment.kind) {
        case "card":
            return `Processed card payment of $${payment.amount} with last 4 digits ${payment.last4}`;
        case "bank":
            return `Processed bank transfer of $${payment.amount} from account ${payment.accountID}`;
        case "gift":
            return `Processed gift card payment of $${payment.amount} with code ${payment.code}`;
        default:
            const unhandled: never = payment; // This line ensures that all cases are handled. If a new payment type is added, TypeScript will throw an error here.
            throw new Error(`Unhandled payment type: ${unhandled}`);
            
    }   
}

console.log(processPayment({ amount: 100, kind: "card", last4: "1234" }));


// Every discriminated union is a union, but not every union is discriminated
  