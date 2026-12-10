package coloc;

import coloc.Model.*;
import java.time.LocalDate;
import java.util.*;
import org.springframework.stereotype.Service;

// Données en mémoire : remises à zéro à chaque redémarrage
@Service
public class Store {
    final List<String> members = List.of("Adnan", "Inès", "Karim", "Léa");
    private final List<String> chores = List.of("Vaisselle", "Poubelles", "Salle de bain", "Sol");
    private final Set<String> done = new HashSet<>();
    final List<Expense> expenses = new ArrayList<>();
    final List<Case> cases = new ArrayList<>();
    private long nextId = 1;

    public Store() {
        addExpense("Inès", "Courses", 6240);
        addCase("Léa", "Karim", "Il a fini mon fromage.");
    }

    private long week() { return (LocalDate.now().toEpochDay() + 3) / 7; }

    List<Chore> chores() {
        var list = new ArrayList<Chore>();
        for (int i = 0; i < chores.size(); i++) {
            var name = chores.get(i);
            list.add(new Chore(name, members.get((int) ((week() + i) % members.size())), done.contains(week() + name)));
        }
        return list;
    }

    void finish(String me, String name) {
        if (chores().stream().anyMatch(c -> c.name().equals(name) && c.assignee().equals(me))) done.add(week() + name);
    }

    void addExpense(String me, String label, long cents) {
        expenses.add(new Expense(nextId++, label, cents, me));
    }

    List<Debt> debts() {
        long[] b = new long[members.size()];
        for (var e : expenses) {
            b[members.indexOf(e.payer())] += e.cents();
            for (int i = 0; i < b.length; i++) b[i] -= e.cents() / b.length + (i < e.cents() % b.length ? 1 : 0);
        }
        var out = new ArrayList<Debt>();
        for (int from = 0; from < b.length; from++)
            for (int to = 0; to < b.length; to++) {
                long amount = Math.min(-b[from], b[to]);
                if (amount <= 0) continue;
                out.add(new Debt(members.get(from), members.get(to), amount));
                b[from] += amount;
                b[to] -= amount;
            }
        return out;
    }

    void addCase(String me, String to, String text) {
        cases.add(new Case(nextId++, me, to, text));
    }

    void vote(Case c, String me, boolean guilty) {
        if (c.verdict != null || me.equals(c.from) || me.equals(c.to)) return;
        c.votes.put(me, guilty);
        if (c.votes.size() == members.size() - 2)
            c.verdict = c.votes.values().stream().filter(v -> v).count() > c.votes.size() / 2;
    }
}
