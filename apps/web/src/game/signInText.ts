import type { SignInError } from "../hooks/useAccount";

// Sign-in problems in words, shown under the field on whichever step went wrong.
export const signInErrorText = ({ error, waitS }: SignInError): string => {
  switch (error) {
    case "badEmail":
      return "That doesn't look like an email address.";
    case "badCode":
      return "Enter all 6 digits.";
    case "wrongCode":
      return "That code didn't match. Check the email and try again.";
    case "expired":
      return "That code has expired. Send a new one.";
    case "locked":
      return "Too many wrong tries. Send a new code.";
    case "tooSoon":
      return `Wait ${waitS ?? 30} s before asking for another code.`;
    case "rateLimited":
      return `Too many codes. Try again in ${Math.ceil((waitS ?? 3600) / 60)} min.`;
    case "emailFailed":
      return "We couldn't send the email. Try again in a minute.";
    case "badName":
      return "3 to 8 letters, numbers or _.";
    case "nameTaken":
      return "That name is taken.";
    case "nameSet":
      return "You already have a driver name.";
    case "signedOut":
      return "You were signed out. Start again.";
    case "network":
      return "Can't reach the server. Check your connection.";
    default: {
      const unhandled: never = error; // a new error code won't compile until it has words here
      return unhandled;
    }
  }
};