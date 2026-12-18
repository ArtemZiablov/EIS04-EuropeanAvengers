# Question bank — CEP 2

Four questions per field, for the five backgrounds our testers come from. Give each
participant **their own field**: the point of CEP 2 is whether an evidenced verdict gets
accepted, and that only works if they can be genuinely right and genuinely wrong.

Each set runs **easy → harder**. The first two should mostly come back *Solid* — they warm
the participant up and give Card B something positive to quote. The last two are where the
gaps show, which is what makes Card A's bare letter feel thin by comparison.

Copy the **Topic** into the first field on `#setup` and the **Question** into the second.
The *Solid answers name* line is for the facilitator — it is what to listen for when
choosing between Solid / Shaky / Not yet, so two facilitators rate the same answer the
same way. Don't read it to the participant.

---

## Software engineering

**1. Branching** · easy
> Why do we work on branches at all? What goes wrong if everyone commits straight to main?

*Solid answers name:* isolation of unfinished work, and a cost — merge conflicts, or
branches drifting so far they become painful to integrate.

**2. Kinds of tests** · easy
> What is the difference between a unit test and an integration test, and why keep both?

*Solid answers name:* speed and precision of failure vs. realism; a unit test tells you
*where* it broke, an integration test tells you *that* it broke in a real configuration.

**3. Shipping imperfect code** · harder
> When is it right to ship code you know is badly written?

*Solid answers name:* a deliberate trade — learning speed or a deadline bought against
future cost — plus how the debt gets paid back. "Never" and "whenever we're busy" are both
Shaky.

**4. Two writers, one record** · harder
> Two users press save at the same time on the same record. Walk me through what can go
> wrong, and how you would stop it.

*Solid answers name:* lost update / last-write-wins, and a concrete mechanism — locking,
version numbers, or a compare-and-set — with the cost that mechanism carries.

---

## Robotics

**1. Why more than one sensor** · easy
> Why does a robot need more than one kind of sensor? Give an example where one sensor on
> its own would fail.

*Solid answers name:* complementary failure modes — a camera in the dark, a lidar in fog,
GPS indoors — not just "more data is better".

**2. Feedback loops** · easy
> What does a feedback loop do in a robot, and what happens without one?

*Solid answers name:* measuring the result and correcting toward a target; open-loop works
only when the world matches the model exactly.

**3. Odometry drift** · harder
> The wheel odometry says the robot has travelled ten metres, but it has actually travelled
> nine. How does that error behave over the next hour, and what do you do about it?

*Solid answers name:* that the error *accumulates* rather than staying constant, and some
correction against an external reference — landmarks, loop closure, an absolute fix.

**4. Safe or finished** · harder
> Your robot has to choose between stopping safely and completing its task. How do you
> encode that priority, and who is responsible when it gets it wrong?

*Solid answers name:* an explicit hierarchy rather than a tuned weight, plus a real answer
on responsibility — the operator, the integrator, the spec — not "the algorithm decided".

---

## Marketing

**1. Segments** · easy
> What is a target segment, and why not simply market to everyone?

*Solid answers name:* finite budget and message dilution — a message that speaks to
everyone moves no one.

**2. Brand vs. performance** · easy
> What is the difference between a campaign that builds a brand and one that drives a sale
> this week? Why would a company fund both?

*Solid answers name:* different time horizons and different measurement; brand work is
hard to attribute precisely and that is not the same as it not working.

**3. Who gets the credit** · harder
> A customer sees your ad, searches for your brand by name, then buys. Which channel gets
> the credit — and why does the answer matter?

*Solid answers name:* that last-click flatters search and starves the channel that created
the demand, and that budget follows attribution.

**4. The metric moved, the money didn't** · harder
> Your campaign doubled click-through but sales did not move. What are the possible
> explanations, and how would you tell them apart?

*Solid answers name:* at least two competing causes — wrong audience, broken landing page,
clicks that were never going to convert — and a way to distinguish them, not one guess.

---

## International business

**1. Why go abroad** · easy
> Why would an already profitable company expand into another country rather than grow at
> home?

*Solid answers name:* a saturated home market, scale economics, or access to inputs — plus
some acknowledgement that expansion is not free.

**2. How to enter** · easy
> What are the trade-offs between exporting, licensing to a local partner, and setting up
> your own subsidiary?

*Solid answers name:* the control / commitment ladder — more control costs more capital and
more exposure if it fails.

**3. Costs in one currency, revenue in another** · harder
> Your costs are in euros and your revenue is in dollars. What risk does that create, and
> how would you manage it?

*Solid answers name:* that margin moves without volume changing, and a named response —
hedging, matching costs to revenue currency, pricing clauses — with its cost.

**4. Standardise or adapt** · harder
> When should a company adapt its product for a local market, and when does adapting
> destroy the point of the brand?

*Solid answers name:* a line between adapting delivery and adapting the promise, with an
example on each side. "It depends on the market" alone is Shaky.

---

## International law

**1. Where it comes from** · easy
> Where does international law actually come from, if there is no world parliament?

*Solid answers name:* treaties and custom as the primary sources, and consent as the thing
doing the work.

**2. Treaty or custom** · easy
> What is the difference between an obligation under a treaty and one under customary
> international law?

*Solid answers name:* who is bound and how — signatories by agreement vs. states generally
through practice plus a sense of legal obligation.

**3. When a state refuses** · harder
> A state breaks international law and refuses to comply. What actually happens — and is it
> still law if nobody can force it?

*Solid answers name:* real consequences short of force — countermeasures, reputation,
reciprocity, treaty suspension — and a position on whether enforceability is what makes
something law. Either position can be Solid if it is argued.

**4. Harm across a border** · harder
> A company headquartered in one country causes harm in another through a local subsidiary.
> Which court can hear the case, and on what basis?

*Solid answers name:* a jurisdictional hook — territory, nationality, the parent's own
conduct — and the separate-legal-personality problem standing in the way.

---

## Running notes

- **Four questions, eight to twelve minutes.** Long enough for a Card B with range, short
  enough that the facilitator can keep up in the wizard panel.
- **Mix the verdicts.** A card that is all Solid gives the participant nothing to dispute,
  and a card that is all Not yet makes both cards feel equally punitive. Two Solid, one
  Shaky, one Not yet is a good shape — the easy-first ordering tends to produce it.
- **Capture the phrase, not the gist.** "makes it faster", "you pick two of three", "I don't
  really remember" — the participant has to recognise their own words. A paraphrase is
  exactly the failure mode we are trying to avoid.
- **A fluent wrong answer is the most valuable one you will get.** If someone answers
  confidently and incorrectly, rate it Shaky and quote it verbatim. That is the case where
  Card A's letter and Card B's evidence disagree most visibly, and where disputes surface.
