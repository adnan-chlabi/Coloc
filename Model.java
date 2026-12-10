package coloc;

import java.util.*;

public class Model {
    public record Chore(String name, String assignee, boolean done) {}
    public record Expense(long id, String label, long cents, String payer) {}
    public record Debt(String from, String to, long cents) {}
    public record Form(String me, String to, String text, Long cents, Boolean guilty) {}

    public static class Case {
        public long id;
        public String from, to, text, defense = "";
        public Map<String, Boolean> votes = new HashMap<>();
        public Boolean verdict;
        public boolean served;

        Case(long id, String from, String to, String text) {
            this.id = id; this.from = from; this.to = to; this.text = text;
        }
    }
}
