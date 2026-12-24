export interface Customer {
  firstName: string;
  lastName: string;
  street: string;
  city: string;
  state: string;
  zipCode: string;
  phoneNumber: string;
  ssn: string;
  username: string;
  password: string;
}

function randomPhoneNumber(): string {
  return '555' + Math.floor(1_000_000 + Math.random() * 8_999_999);
}

function randomSsn(): string {
  const a = Math.floor(100 + Math.random() * 899);
  const b = Math.floor(10 + Math.random() * 89);
  const c = Math.floor(1000 + Math.random() * 8999);
  return `${a}-${b}-${c}`;
}

/**
 * ParaBank enforces username uniqueness (confirmed live: re-registering an
 * existing username renders ".error" text "This username already exists."),
 * so every generated customer needs a unique username per test run.
 *
 * CUSTOMER.USERNAME is VARCHAR(20) (confirmed live via a direct HSQLDB
 * query) -- a `qa_user_` + Date.now() + random suffix easily runs to 24+
 * characters, gets silently truncated server-side, and since Date.now()'s
 * leading digits barely change within one test session, many generated
 * usernames truncate to the SAME 20-char prefix and collide on the
 * uniqueness check, producing a false "already exists" for usernames that
 * were never actually used before. Kept well under 20 chars here with a
 * short high-entropy suffix instead of a raw timestamp.
 */
export function randomCustomer(): Customer {
  const suffix = Math.random().toString(36).slice(2, 10); // 8 base36 chars

  return {
    firstName: 'Banking',
    lastName: `QaTester${suffix}`,
    street: '123 Test St',
    city: 'Testville',
    state: 'CA',
    zipCode: '90001',
    phoneNumber: randomPhoneNumber(),
    ssn: randomSsn(),
    username: `qa_${suffix}`, // 3 + 8 = 11 chars, well under the 20-char column limit
    password: 'TestPass123!',
  };
}
