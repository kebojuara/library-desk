package db.migration;

import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.nio.charset.StandardCharsets;
import java.sql.SQLException;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

public class V4__Protect_legacy_credentials extends BaseJavaMigration {
    private static final Pattern EMAIL = Pattern.compile("[^\\s@]+@[^\\s@]+\\.[^\\s@]+");

    @Override
    public void migrate(Context context) throws SQLException {
        var connection = context.getConnection();
        var encoder = new BCryptPasswordEncoder(12);
        Map<String, Integer> addresses = new HashMap<>();
        try (var query = connection.createStatement();
             var rows = query.executeQuery("SELECT address FROM `user`")) {
            while (rows.next()) {
                String email = normalized(rows.getString(1));
                if (email != null) addresses.merge(email, 1, Integer::sum);
            }
        }
        try (var query = connection.createStatement();
             var rows = query.executeQuery("SELECT id, address, email, password FROM `user`");
             var update = connection.prepareStatement("UPDATE `user` SET email = ?, password = ? WHERE id = ?")) {
            while (rows.next()) {
                String email = normalized(rows.getString("address"));
                String password = rows.getString("password");
                if (rows.getString("email") != null) continue;
                boolean unique = email != null && addresses.get(email) == 1;
                boolean usable = unique && password != null && !password.isBlank()
                        && password.length() >= 12 && password.getBytes(StandardCharsets.UTF_8).length <= 72;
                update.setString(1, unique ? email : null);
                update.setString(2, usable ? encoder.encode(password) : null);
                update.setString(3, rows.getString("id"));
                update.executeUpdate();
            }
        }
    }

    private String normalized(String value) {
        if (value == null) return null;
        String email = value.strip().toLowerCase(Locale.ROOT);
        return email.length() <= 255 && EMAIL.matcher(email).matches() ? email : null;
    }
}
