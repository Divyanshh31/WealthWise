import java.sql.*;
import java.nio.file.*;

class Provision {
    public static void main(String[] args) throws Exception {
        var admin = Files.readString(Path.of("admin.txt")).strip();
        var app = Files.readString(Path.of("app.txt")).strip();
        if (!app.matches("[a-fA-F0-9]{64}")) throw new IllegalArgumentException();
        try (var connection = DriverManager.getConnection("jdbc:postgresql://127.0.0.1:55432/postgres","ww_admin",admin);
             var sql = connection.createStatement()) {
            if (!sql.executeQuery("select 1 from pg_roles where rolname='wealthwise'").next())
                sql.execute("create role wealthwise login password '" + app + "'");
            if (!sql.executeQuery("select 1 from pg_database where datname='wealthwise'").next())
                sql.execute("create database wealthwise owner wealthwise");
        }
    }
}
