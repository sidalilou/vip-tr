import React, { useState } from "react";
import {
  Platform, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps,
} from "react-native";
import {
  feedbackSchema, guestTripSchema, messageSchema, parseLocalTime, phaseLabels,
  tipOptions, tripTypes, type GuestTrip,
} from "@vip/shared";

const API = process.env.EXPO_PUBLIC_API_URL || "http://localhost:3001";

export async function post<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`${API}/api/${path}`, {
    method: "POST",
    credentials: "omit",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    if (response.status === 429) throw new Error("Too many requests. Please wait a minute and try again.");
    if (path === "trips/lookup" && response.status === 404) throw new Error("No matching trip. Check the reference and email.");
    if (response.status === 409) throw new Error("This trip has changed. Refresh to see the latest details.");
    if (path === "bookings" && response.status === 400) throw new Error("Check the pickup time, party size and vehicle before submitting.");
    throw new Error("Unable to complete the request. Please try again later.");
  }
  return response.json();
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label} autoCorrect={false} autoComplete="off"
        placeholderTextColor="#667181" onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        style={[styles.input, props.multiline && styles.multiline, focused && styles.focused]}
        {...props}
      />
    </View>
  );
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  selected?: boolean;
  primary?: boolean;
  disabled?: boolean;
};

export function Button({ label, onPress, selected, primary, disabled }: ButtonProps) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected, disabled }}
      disabled={disabled} onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.button, selected && styles.selected, primary && styles.primary, focused && styles.focused,
        (pressed || disabled) && styles.muted,
      ]}
    >
      <Text style={[styles.label, styles.buttonText, selected && styles.selectedText]}>
        {selected ? "✓  " : ""}{label}
      </Text>
    </Pressable>
  );
}

export type GuestKey = { reference: string; email: string };

const statusLabels = {
  REQUESTED: "Requested · Not yet confirmed",
  QUOTED: "Quoted · Not yet confirmed",
  CONFIRMED: "Confirmed",
  CANCELLED: "Cancelled",
  COMPLETED: "Completed",
};

function Details({ trip }: { trip: GuestTrip }) {
  const { input, status, quoteCents, currency } = trip;
  const pickup = parseLocalTime(input.pickupLocal, input.timezone);
  return (
    <View style={styles.card}>
      <Text style={styles.eyebrow}>{tripTypes[input.service]}</Text>
      <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.heading}>
        {statusLabels[status]}
      </Text>
      {status === "CONFIRMED" && <Text style={styles.label}>{phaseLabels[trip.phase]}</Text>}
      {(status === "CONFIRMED" || status === "COMPLETED") && trip.chauffeur && (
        <Text style={styles.body}>Chauffeur: {trip.chauffeur}</Text>
      )}
      <Text style={styles.body}>{input.pickup} → {input.destination}</Text>
      <Text style={styles.body}>{pickup.toFormat("MMM d, yyyy 'at' h:mm a")} · {input.timezone}</Text>
      {input.flightNumber && <Text style={styles.body}>Flight: {input.flightNumber}</Text>}
      <Text style={styles.body}>{trip.vehicle.name} · {input.passengers} passengers · {input.luggage} large bags</Text>
      <Text style={styles.label}>
        {quoteCents !== null ? `Dispatch quote · ${(quoteCents / 100).toFixed(2)} ${currency}` : "No quote recorded"}
      </Text>
    </View>
  );
}

export function Trip({ initialKey, onClose }: { initialKey?: GuestKey; onClose: () => void }) {
  const [reference, setReference] = useState(initialKey?.reference ?? "");
  const [email, setEmail] = useState(initialKey?.email ?? "");
  const [trip, setTrip] = useState<GuestTrip>();
  const [message, setMessage] = useState("");
  const [rating, setRating] = useState(0);
  const [tipPercent, setTipPercent] = useState<number>(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function act(action: "lookup" | "message" | "feedback") {
    const key = guestTripSchema.safeParse({ reference, email: email.trim() });
    setNotice("");
    setError("");
    if (!key.success) {
      setError("Enter the complete VIP- reference and the email used for the request.");
      return;
    }
    setBusy(true);
    try {
      if (action === "feedback" && trip) {
        const feedback = feedbackSchema.safeParse({ ...key.data, rating, tipPercent });
        if (!feedback.success) {
          setError("Select a rating from 1 to 5 and a simulated tip.");
          return;
        }
        await post("trips/feedback", feedback.data);
        setTrip({ ...trip, rating, tipPercent });
        setNotice("Thank you. Your feedback was recorded. No payment was taken.");
        return;
      }
      if (action === "message") {
        const text = messageSchema.safeParse(message);
        if (!text.success) {
          setError("Enter a message of up to 700 characters.");
          return;
        }
        await post("trips/message", { ...key.data, text: text.data });
        setMessage("");
        setNotice("Message sent to dispatch.");
      }
      setTrip(await post<GuestTrip>("trips/lookup", key.data));
      if (action === "lookup" && trip) setNotice("Trip details refreshed.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update this trip. Please refresh.");
    } finally {
      setBusy(false);
    }
  }

  const active = trip && ["REQUESTED", "QUOTED", "CONFIRMED"].includes(trip.status);
  const alerts = (
    <>
      {busy && <Text style={styles.body} accessibilityLiveRegion="polite">Updating…</Text>}
      {notice && <Text style={styles.label} accessibilityLiveRegion="polite">{notice}</Text>}
      {error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
    </>
  );

  if (!trip) return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.heading}>Find your journey</Text>
      <Text style={styles.body}>Use the private reference and email from your request to check dispatch updates.</Text>
      <Field label="Request reference" value={reference} onChangeText={setReference} autoCapitalize="characters"
        placeholder="VIP-…" editable={!busy} />
      <Field label="Booking email" value={email} onChangeText={setEmail} autoCapitalize="none"
        keyboardType="email-address" editable={!busy} />
      {alerts}
      <Button primary label="View trip" onPress={() => act("lookup")} disabled={busy} />
      {initialKey && <Button label="Clear details" onPress={onClose} disabled={busy} />}
    </View>
  );

  return (
    <>
      <Details trip={trip} />
      <View style={styles.row}>
        <Button label="Refresh trip" onPress={() => act("lookup")} disabled={busy} />
        <Button label="Close trip" onPress={onClose} disabled={busy} />
      </View>
      {(active || trip.messages.length > 0) && (
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.heading}>Dispatch messages</Text>
          <Text style={styles.body}>{active
            ? "Messages go to dispatch, not the chauffeur. Refresh your trip to see replies."
            : "This conversation is closed."}</Text>
          {trip.messages.map((entry, index) => (
            <View key={`${entry.createdAt}-${index}`} style={styles.message}>
              <Text style={styles.label}>{entry.sender === "GUEST" ? "You" : "Dispatch"} · {new Date(entry.createdAt).toLocaleString()}</Text>
              <Text style={styles.body}>{entry.text}</Text>
            </View>
          ))}
          {active && <>
            <Field label="Message to dispatch" multiline maxLength={700} value={message}
              onChangeText={setMessage} editable={!busy} />
            <Button primary label="Send to dispatch" onPress={() => act("message")} disabled={busy} />
          </>}
        </View>
      )}
      {trip.status === "COMPLETED" && (
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.heading}>Your ride</Text>
          <Text style={styles.body}>Tips are simulated only. No money changes hands.</Text>
          {trip.rating !== null ? (
            <Text style={styles.label}>Rating: {trip.rating}/5 · Simulated tip: {trip.tipPercent ?? 0}%</Text>
          ) : <>
            <Text style={styles.label}>Rating out of 5</Text>
            <View style={styles.row}>
              {[1, 2, 3, 4, 5].map(value => (
                <Button key={value} label={`${value} ★`} selected={rating === value}
                  onPress={() => setRating(value)} disabled={busy} />
              ))}
            </View>
            <Text style={styles.label}>Simulated tip</Text>
            <View style={styles.row}>
              {tipOptions.map(value => (
                <Button key={value} label={value ? `${value}%` : "None"} selected={tipPercent === value}
                  onPress={() => setTipPercent(value)} disabled={busy} />
              ))}
            </View>
            <Button primary label="Submit feedback" onPress={() => act("feedback")} disabled={busy} />
          </>}
        </View>
      )}
      {alerts}
    </>
  );
}

const navy = "#10233a";
const ivory = "#f7f4ec";
const gold = "#e5c78c";
const serif = Platform.select({ ios: "Georgia", android: "serif", default: "Georgia, serif" });

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: navy },
  page: { flexGrow: 1, backgroundColor: ivory, paddingBottom: 72 },
  masthead: { backgroundColor: navy, paddingHorizontal: 20, paddingVertical: 26, alignItems: "center", gap: 8 },
  brand: { color: gold, fontFamily: serif, fontSize: 36, letterSpacing: 2 },
  subtitle: { color: ivory, fontSize: 12, fontWeight: "600", letterSpacing: 2, textAlign: "center" },
  content: { width: "100%", maxWidth: 680, alignSelf: "center", padding: 16, gap: 16 },
  eyebrow: { color: "#79571d", fontSize: 13, letterSpacing: 1.2, fontWeight: "700", textTransform: "uppercase" },
  title: { fontFamily: serif, fontSize: 32, color: navy },
  heading: { color: navy, fontSize: 25, fontFamily: serif },
  body: { color: "#425365", fontSize: 16, lineHeight: 24 },
  card: { backgroundColor: "#fffefa", borderWidth: 1, borderColor: "#dfd8ca", borderRadius: 16, padding: 18, gap: 14 },
  message: { backgroundColor: ivory, padding: 12, gap: 6, borderRadius: 10 },
  field: { gap: 6 },
  label: { color: navy, fontSize: 16, fontWeight: "600" },
  input: { minHeight: 48, padding: 12, color: navy, fontSize: 16, backgroundColor: "#fff", borderRadius: 8, borderWidth: 1, borderColor: "#88877e" },
  multiline: { minHeight: 94, textAlignVertical: "top" },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  half: { flexGrow: 1, flexBasis: 108, minWidth: 0 },
  button: { flexGrow: 1, maxWidth: "100%", minHeight: 48, borderWidth: 1, borderColor: "#85877f", backgroundColor: "#fffefa", paddingHorizontal: 12, paddingVertical: 12, borderRadius: 10, justifyContent: "center" },
  buttonText: { textAlign: "center" },
  selected: { backgroundColor: navy, borderColor: navy },
  selectedText: { color: ivory },
  primary: { backgroundColor: gold, borderColor: "#906a2e" },
  focused: { borderWidth: 2, borderColor: "#a06b18", paddingHorizontal: 11, paddingVertical: 11 },
  muted: { opacity: 0.6 },
  error: { fontSize: 16, color: "#942b26", fontWeight: "600" },
});
