package com.qa.banking.testdata;

import java.util.concurrent.ThreadLocalRandom;

/**
 * ParaBank enforces username uniqueness (confirmed live: re-registering an
 * existing username renders ".error" text "This username already exists."),
 * so every generated customer needs a unique username per test run.
 *
 * CUSTOMER.USERNAME is VARCHAR(20) (confirmed live via a direct HSQLDB
 * query) -- "qa_user_" + a 9-digit nanoTime suffix stays at 17 chars, safely
 * under that limit. The TypeScript factory originally used a raw
 * Date.now()-based suffix that exceeded 20 chars and got silently truncated
 * server-side, causing cross-run username collisions on the truncated
 * prefix; keep any future suffix change here similarly short.
 */
public final class CustomerFactory {

    private CustomerFactory() {}

    public static Customer randomCustomer() {
        String suffix = Long.toString(System.nanoTime() % 1_000_000_000L);

        return new Customer(
                "Banking",
                "QaTester" + suffix,
                "123 Test St",
                "Testville",
                "CA",
                "90001",
                randomPhoneNumber(),
                randomSsn(),
                "qa_user_" + suffix,
                "TestPass123!"
        );
    }

    private static String randomPhoneNumber() {
        return "555" + ThreadLocalRandom.current().nextInt(1_000_000, 9_999_999);
    }

    private static String randomSsn() {
        ThreadLocalRandom r = ThreadLocalRandom.current();
        return String.format("%03d-%02d-%04d", r.nextInt(100, 999), r.nextInt(10, 99), r.nextInt(1000, 9999));
    }
}
