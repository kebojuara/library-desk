package db.migration;

import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;

import java.sql.SQLException;
import java.util.HashSet;
import java.util.Set;

public class V2__Normalize_legacy_book_table extends BaseJavaMigration {
    @Override
    public void migrate(Context context) throws SQLException {
        try (var statement = context.getConnection().createStatement()) {
            Set<String> tables = new HashSet<>();
            try (var rows = statement.executeQuery("""
                    SELECT table_name FROM information_schema.tables
                    WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE'
                    """)) {
                while (rows.next()) tables.add(rows.getString(1));
            }
            boolean lowercase = tables.contains("book");
            boolean uppercase = tables.contains("Book");
            if (lowercase == uppercase || !tables.contains("order_details") || !tables.contains("user")) {
                throw new SQLException("Expected a single legacy book table, order_details and user. Review the schema before migration.");
            }
            if (uppercase) statement.execute("RENAME TABLE `Book` TO book");
        }
    }
}
