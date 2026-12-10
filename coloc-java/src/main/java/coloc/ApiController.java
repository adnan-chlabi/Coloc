package coloc;

import coloc.Model.Form;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class ApiController {
    private final Store store;

    ApiController(Store store) { this.store = store; }

    @GetMapping("/state")
    public Map<String, Object> state() {
        synchronized (store) {
            return Map.of("members", store.members, "chores", store.chores(), "expenses", store.expenses,
                    "debts", store.debts(), "cases", store.cases);
        }
    }

    @PostMapping("/{action}/{key}")
    public Map<String, Object> act(@PathVariable String action, @PathVariable String key, @RequestBody Form f) {
        synchronized (store) {
            check(store.members.contains(f.me()));
            switch (action) {
                case "chore" -> store.finish(f.me(), key);
                case "expense" -> {
                    check(text(f.text()) && f.cents() != null && f.cents() > 0 && f.cents() < 10_000_000);
                    store.addExpense(f.me(), f.text(), f.cents());
                }
                case "remove" -> store.expenses.removeIf(e -> e.payer().equals(f.me()) && String.valueOf(e.id()).equals(key));
                case "complain" -> {
                    check(text(f.text()) && f.to() != null && store.members.contains(f.to()) && !f.to().equals(f.me()));
                    store.addCase(f.me(), f.to(), f.text());
                }
                default -> {
                    var c = store.cases.stream().filter(x -> String.valueOf(x.id).equals(key)).findFirst().orElse(null);
                    check(c != null);
                    if (action.equals("defense") && f.me().equals(c.to) && text(f.text())) c.defense = f.text();
                    if (action.equals("vote") && f.guilty() != null) store.vote(c, f.me(), f.guilty());
                    if (action.equals("served") && f.me().equals(c.from)) c.served = true;
                }
            }
            return state();
        }
    }

    private boolean text(String s) { return s != null && !s.isBlank() && s.length() <= 200; }

    private void check(boolean ok) {
        if (!ok) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    }
}
