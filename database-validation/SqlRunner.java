import java.sql.*;

/**
 * Minimal JDBC CLI: connects to ParaBank's own embedded HSQLDB and prints
 * tab-separated rows for a single SQL statement. Deliberately depends on
 * nothing but the JDK (java.sql.*) so it compiles with a plain `javac`, no
 * classpath needed -- the HSQLDB driver only needs to be on the classpath
 * at RUN time, which db.ts supplies from the jar already bundled inside the
 * ParaBank container itself (WEB-INF/lib/hsqldb-2.7.4.jar), avoiding any
 * dependency on a host-machine Maven cache.
 */
public class SqlRunner {
    public static void main(String[] args) throws Exception {
        String sql = args[0];
        try (Connection conn = DriverManager.getConnection(
                "jdbc:hsqldb:hsql://localhost:9001/parabank", "sa", "");
             Statement st = conn.createStatement();
             ResultSet rs = st.executeQuery(sql)) {

            int columnCount = rs.getMetaData().getColumnCount();
            while (rs.next()) {
                StringBuilder row = new StringBuilder();
                for (int i = 1; i <= columnCount; i++) {
                    if (i > 1) row.append('\t');
                    String value = rs.getString(i);
                    row.append(value == null ? "NULL" : value);
                }
                System.out.println(row);
            }
        }
    }
}
