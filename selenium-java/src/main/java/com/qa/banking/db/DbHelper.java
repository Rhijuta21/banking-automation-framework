package com.qa.banking.db;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Direct DB access for assertions the UI layer can't make cheaply or at all
 * (e.g. "is the source account's balance EXACTLY unchanged, not off by a
 * cent"). Tests should prefer the UI for anything a user could actually
 * observe -- this is for ground truth checks behind that.
 *
 * Runs through `docker exec ... java SqlRunner` rather than a host-side
 * JDBC connection, reusing the SAME SqlRunner.java source the TypeScript
 * stack's database-validation/db.ts compiles and copies in -- a single
 * source of truth for the query runner shared across both stacks, not a
 * duplicated implementation. See database-validation/db.ts for the full
 * rationale (why java+the container's own bundled HSQLDB driver jar,
 * rather than a host-machine Maven cache dependency).
 */
public final class DbHelper {

    private static final String CONTAINER = System.getProperty("parabank.container", "banking-qa-parabank");
    private static final String HSQLDB_JAR = "/usr/local/tomcat/webapps/parabank/WEB-INF/lib/hsqldb-2.7.4.jar";
    private static final String RUNNER_IN_CONTAINER = "/tmp/SqlRunner.class";

    private static boolean prepared = false;

    private DbHelper() {}

    private static synchronized void prepare() {
        if (prepared) {
            return;
        }
        try {
            Path sharedRunnerSource = Path.of("..", "database-validation", "SqlRunner.java");
            Path compiledDir = Path.of("..", "database-validation");

            run("javac", sharedRunnerSource.toString(), "-d", compiledDir.toString());
            run("docker", "cp", compiledDir.resolve("SqlRunner.class").toString(),
                    CONTAINER + ":" + RUNNER_IN_CONTAINER);

            prepared = true;
        } catch (Exception e) {
            throw new RuntimeException("Failed to prepare SqlRunner", e);
        }
    }

    public static List<List<String>> query(String sql) {
        prepare();
        try {
            List<String> command = new ArrayList<>(List.of(
                    "docker", "exec", CONTAINER,
                    "java", "-cp", "/tmp:" + HSQLDB_JAR, "SqlRunner", sql));
            return run(command.toArray(new String[0]));
        } catch (Exception e) {
            throw new RuntimeException("DB query failed: " + sql, e);
        }
    }

    private static List<List<String>> run(String... command) throws Exception {
        ProcessBuilder builder = new ProcessBuilder(command);
        builder.redirectErrorStream(false);

        Process process = builder.start();
        List<List<String>> rows = new ArrayList<>();

        try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(process.getInputStream(), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                if (!line.isEmpty()) {
                    rows.add(List.of(line.split("\t", -1)));
                }
            }
        }

        process.waitFor();
        return rows;
    }

    public static double getAccountBalance(String accountId) {
        List<List<String>> rows = query("SELECT balance FROM account WHERE id = " + Integer.parseInt(accountId));
        return rows.isEmpty() ? Double.NaN : Double.parseDouble(rows.get(0).get(0));
    }

    public static int getTransactionCount(String accountId) {
        List<List<String>> rows = query(
                "SELECT COUNT(*) FROM transaction WHERE account_id = " + Integer.parseInt(accountId));
        return rows.isEmpty() ? 0 : Integer.parseInt(rows.get(0).get(0));
    }

    public static Integer getCustomerIdByUsername(String username) {
        List<List<String>> rows = query("SELECT id FROM customer WHERE username = '" + sanitize(username) + "'");
        return rows.isEmpty() ? null : Integer.parseInt(rows.get(0).get(0));
    }

    public static boolean accountExists(String accountId) {
        List<List<String>> rows = query(
                "SELECT COUNT(*) FROM account WHERE id = " + Integer.parseInt(accountId));
        return !rows.isEmpty() && Integer.parseInt(rows.get(0).get(0)) > 0;
    }

    public static List<String> getTransactionDescriptions(String accountId) {
        List<List<String>> rows = query(
                "SELECT description FROM transaction WHERE account_id = " + Integer.parseInt(accountId) + " ORDER BY id");
        List<String> descriptions = new ArrayList<>();
        for (List<String> row : rows) {
            descriptions.add(row.get(0));
        }
        return descriptions;
    }

    private static String sanitize(String value) {
        Matcher matcher = Pattern.compile("[^a-zA-Z0-9@._-]").matcher(value);
        return matcher.replaceAll("");
    }
}
