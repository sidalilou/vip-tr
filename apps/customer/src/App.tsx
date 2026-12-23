import React, { useRef, useState } from "react";
import { Keyboard, Platform, ScrollView, StatusBar, Text, View } from "react-native";
import {
  changeService, charterEnd, exampleFleet, fleetAssumption, parseStopsDraft, recommendVehicle,
  rideRequests, suitableVehicles, tripSummary, tripTypes, validateBooking, type BookingInput,
} from "@vip/shared";
import { Button, Field, post, styles, Trip, type GuestKey } from "./Trip";

const initial: BookingInput = {
  service: "TRANSFER", pickup: "", destination: "", flightNumber: "", pickupLocal: "",
  timezone: "America/Los_Angeles", endLocal: "", stops: [], passengers: 1, luggage: 0,
  vehicleId: "sedan", contactName: "", phone: "", email: "", company: "", notes: "",
};

type Receipt = {
  reference: string;
  notificationStatus: "SENT" | "FAILED";
  dispatchNotificationStatus: "SENT" | "FAILED";
};

const fieldErrors: Record<string, string> = {
  pickup: "Enter the pickup address or airport.", destination: "Enter a destination.",
  pickupLocal: "Enter the pickup time as YYYY-MM-DD HH:mm.",
  timezone: "Enter a valid IANA time zone, such as America/Los_Angeles.",
  endLocal: "Enter the estimated end as YYYY-MM-DD HH:mm.",
  "airport.airline": "Enter the airline.", "airport.offsetMinutes": "Enter 0 to 360 minutes after scheduled arrival.",
  "passenger.name": "Enter the passenger’s name.", "passenger.phone": "Enter a valid passenger phone number.",
  passengers: "Enter at least one passenger.", luggage: "Enter a bag count, or zero for no bags.",
  vehicleId: "Check the passenger and luggage counts and select a suitable vehicle.",
  contactName: "Enter your name.", phone: "Enter a valid phone number.", email: "Enter a valid email address.",
};

function validationError(cause: unknown) {
  if (cause instanceof Error && "issues" in cause && Array.isArray(cause.issues)) {
    const issue = cause.issues[0];
    if (issue.path[0] === "stops") return "Enter up to 12 stops of at most 300 characters each.";
    return fieldErrors[issue.path.join(".")] ?? issue.message;
  }
  return cause instanceof Error ? cause.message : "Please check the trip details.";
}

function Count({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <View style={styles.half}>
      <Field label={label} keyboardType="number-pad" maxLength={3} value={Number.isFinite(value) ? String(value) : ""}
        onChangeText={text => onChange(/^\d+$/.test(text) ? Number(text) : NaN)} />
    </View>
  );
}

function DateField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <Field label={`${label} (YYYY-MM-DD HH:mm)`} autoCapitalize="none" maxLength={16}
      value={value.replace("T", " ")} onChangeText={v => onChange(v.replace(" ", "T"))} />
  );
}

export default function App() {
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [guest, setGuest] = useState<GuestKey>();
  const [data, setData] = useState(initial);
  const [stopsDraft, setStopsDraft] = useState("");
  const [summary, setSummary] = useState<string[]>();
  const [receipt, setReceipt] = useState<Receipt>();
  const [error, setError] = useState("");
  const [durationError, setDurationError] = useState("");
  const [busy, setBusy] = useState(false);
  const { airport, passenger, requests = [] } = data;
  const vehicles = suitableVehicles(exampleFleet, data.passengers, data.luggage);
  const recommendation = recommendVehicle(exampleFleet, data.passengers, data.luggage);

  function change<K extends keyof BookingInput>(field: K, value: BookingInput[K]) {
    setData(current => {
      const next = { ...current, [field]: value };
      if (field === "passengers" || field === "luggage") {
        next.vehicleId = recommendVehicle(exampleFleet, next.passengers, next.luggage)?.id ?? "";
      }
      return next;
    });
    if (field === "pickupLocal" || field === "timezone" || field === "endLocal") setDurationError("");
    setError("");
  }

  function chooseDuration(hours: number) {
    try {
      change("endLocal", charterEnd(data.pickupLocal, data.timezone, hours));
      setDurationError("");
    } catch (cause) {
      setDurationError(data.pickupLocal ? validationError(cause) : "Enter the pickup date and time first.");
    }
  }

  function top() {
    Keyboard.dismiss();
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  function navigate(toTrip: boolean) {
    const key = receipt ? { reference: receipt.reference, email: data.email } : { reference: "", email: "" };
    setGuest(toTrip ? key : undefined);
    if (receipt) {
      setReceipt(undefined);
      setSummary(undefined);
      setData(initial);
      setStopsDraft("");
    }
    setError("");
    top();
  }

  async function reviewOrSubmit() {
    setError("");
    try {
      const { input, vehicle } = validateBooking({ ...data, email: data.email.trim() }, exampleFleet);
      if (!summary) {
        setSummary(tripSummary(input, vehicle));
        setData(input);
        top();
        return;
      }
      setBusy(true);
      setReceipt(await post<Receipt>("bookings", input));
      top();
    } catch (cause) {
      setError(validationError(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        ref={scroll} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets contentInsetAdjustmentBehavior="automatic"
        style={Platform.OS === "android" && { marginTop: StatusBar.currentHeight }}
      >
        <View style={styles.masthead}>
          <Text style={styles.brand}>Auvrélis</Text>
          <Text style={styles.subtitle}>PRIVATE TRANSPORTATION</Text>
        </View>
        <View style={styles.content}>
          <View style={styles.row}>
            <Button label="Request a ride" selected={!guest} disabled={busy} onPress={() => guest ? navigate(false) : top()} />
            <Button label="My trip" selected={!!guest} disabled={busy} onPress={() => guest ? top() : navigate(true)} />
          </View>

          {guest ? (
            <Trip initialKey={guest.reference ? guest : undefined} onClose={() => navigate(false)} />
          ) : receipt ? (
            <View style={styles.card}>
              <Text style={styles.eyebrow}>Request received</Text>
              <Text accessibilityRole="header" style={styles.heading}>Awaiting dispatch review</Text>
              <Text style={styles.body}>This is not a confirmed booking. Dispatch must check availability and provide a quote.</Text>
              <Text style={styles.label}>Save your private reference</Text>
              <Text selectable style={styles.body}>{receipt.reference}</Text>
              <Text style={styles.body}>Keep this reference private. Use it with your booking email to check your trip.</Text>
              <Text accessibilityLiveRegion="polite" style={styles.body}>
                {receipt.notificationStatus === "SENT" ? "A request receipt email was sent." : "We couldn’t confirm delivery of your receipt email."}
              </Text>
              {receipt.dispatchNotificationStatus === "FAILED" && (
                <Text accessibilityRole="alert" style={styles.error}>The request was saved, but the dispatch email failed.</Text>
              )}
              <Button primary label="Check my trip" onPress={() => navigate(true)} />
              <Button label="Start another request" onPress={() => navigate(false)} />
            </View>
          ) : <>
            <Text style={styles.eyebrow}>{summary ? "02  /  Review" : "01  /  Trip details"}</Text>
            <Text accessibilityRole="header" style={styles.title}>{summary ? "Review your journey" : "Plan your journey"}</Text>
            <Text style={styles.body}>A request is not a confirmed booking. Dispatch checks availability and prepares a quote.</Text>

            {summary ? (
              <View style={styles.card}>
                {summary.map((line, index) => <Text key={index} style={styles.body}>{line}</Text>)}
                <Text style={styles.label}>Booking contact</Text>
                <Text style={styles.body}>{data.contactName} · {data.phone}</Text>
                <Text style={styles.body}>{data.email}</Text>
                {data.company && <Text style={styles.body}>{data.company}</Text>}
                {data.notes && <Text style={styles.body}>Notes: {data.notes}</Text>}
                <Text style={styles.body}>Vehicle and ride preferences are requests, subject to availability.</Text>
              </View>
            ) : <>
              <View style={styles.card}>
                <Text accessibilityRole="header" style={styles.heading}>Route</Text>
                {(["TRANSFER", "AIRPORT", "CHARTER"] as const).map(service => (
                  <Button key={service} label={tripTypes[service]} selected={data.service === service} onPress={() => {
                    setData(current => changeService(current, service));
                    setDurationError("");
                    setError("");
                  }} />
                ))}
                <Field label="Pickup" value={data.pickup} onChangeText={v => change("pickup", v)}
                  placeholder="Address or airport" maxLength={300} />
                <Field label="Stops (optional, one per line)" value={stopsDraft} multiline onChangeText={v => {
                  setStopsDraft(v);
                  change("stops", parseStopsDraft(v));
                }} />
                <Field label="Destination" value={data.destination} onChangeText={v => change("destination", v)}
                  placeholder="Destination address" maxLength={300} />
                {airport && <Field label="Airline" maxLength={80} value={airport.airline}
                  onChangeText={airline => change("airport", { ...airport, airline })} />}
                {data.service !== "CHARTER" && (
                  <Field label={airport ? "Flight number" : "Flight number (optional)"} value={data.flightNumber}
                    maxLength={30} autoCapitalize="characters" onChangeText={v => change("flightNumber", v)} />
                )}
                {airport && <>
                  <View style={styles.row}>
                    <Count label="Minutes after scheduled arrival (0–360)" value={airport.offsetMinutes}
                      onChange={offsetMinutes => change("airport", { ...airport, offsetMinutes })} />
                  </View>
                  <Button label="Request meet & greet" selected={airport.meetAndGreet}
                    onPress={() => change("airport", { ...airport, meetAndGreet: !airport.meetAndGreet })} />
                  <Text style={styles.body}>Include this buffer in your pickup time. Dispatch reviews flight details manually.</Text>
                </>}
              </View>

              <View style={styles.card}>
                <Text accessibilityRole="header" style={styles.heading}>Schedule</Text>
                <DateField label="Local pickup" value={data.pickupLocal} onChange={v => change("pickupLocal", v)} />
                <Field label="Pickup time zone (IANA)" placeholder="America/Los_Angeles" autoCapitalize="none"
                  value={data.timezone} onChangeText={v => change("timezone", v)} maxLength={80} />
                {data.service === "CHARTER" && <>
                  <Text style={styles.label}>Set duration from pickup</Text>
                  <View style={styles.row}>
                    {[2, 4, 8, 10].map(hours => (
                      <Button key={hours} label={`${hours} hours`} onPress={() => chooseDuration(hours)} />
                    ))}
                  </View>
                  {durationError && <Text accessibilityRole="alert" style={styles.error}>{durationError}</Text>}
                  <DateField label="Estimated end" value={data.endLocal} onChange={v => change("endLocal", v)} />
                </>}
              </View>

              <View style={styles.card}>
                <Text accessibilityRole="header" style={styles.heading}>Party & vehicle</Text>
                <View style={styles.row}>
                  <Count label="Passengers" value={data.passengers} onChange={v => change("passengers", v)} />
                  <Count label="Large bags" value={data.luggage} onChange={v => change("luggage", v)} />
                </View>
                {vehicles.map(vehicle => (
                  <Button key={vehicle.id} selected={data.vehicleId === vehicle.id}
                    label={`${vehicle.name}${recommendation?.id === vehicle.id ? " · Recommended" : ""}\n${vehicle.passengers} seats · ${vehicle.largeBags} large bags`}
                    onPress={() => change("vehicleId", vehicle.id)} />
                ))}
                {!vehicles.length && <Text accessibilityRole="alert" style={styles.error}>Check party and luggage counts. No vehicle matches these details.</Text>}
                <Text style={styles.body}>{fleetAssumption}</Text>
              </View>

              <View style={styles.card}>
                <Text accessibilityRole="header" style={styles.heading}>Ride preferences</Text>
                <Text style={styles.body}>Optional requests are subject to availability.</Text>
                <View style={styles.row}>
                  {rideRequests.map(request => (
                    <Button key={request} label={request} selected={requests.includes(request)}
                      onPress={() => change("requests", requests.includes(request)
                        ? requests.filter(item => item !== request) : [...requests, request])} />
                  ))}
                </View>
                <Text style={styles.label}>Cabin temperature</Text>
                <View style={styles.row}>
                  {([undefined, "Cool", "Moderate", "Warm"] as const).map(value => (
                    <Button key={value ?? "any"} label={value ?? "No preference"} selected={data.temperature === value}
                      onPress={() => change("temperature", value)} />
                  ))}
                </View>
                <Field label="Notes for dispatch (optional)" value={data.notes} onChangeText={v => change("notes", v)}
                  maxLength={2000} multiline />
              </View>

              <View style={styles.card}>
                <Text accessibilityRole="header" style={styles.heading}>Booking contact</Text>
                <Field label="Your name" value={data.contactName} maxLength={100} onChangeText={v => change("contactName", v)} />
                <Field label="Your phone" keyboardType="phone-pad" value={data.phone} maxLength={25} onChangeText={v => change("phone", v)} />
                <Field label="Your email" keyboardType="email-address" autoCapitalize="none" maxLength={254}
                  value={data.email} onChangeText={v => change("email", v)} />
                <Field label="Company (optional)" maxLength={150} value={data.company} onChangeText={v => change("company", v)} />
                <Button label="Booking for someone else" selected={!!passenger}
                  onPress={() => change("passenger", passenger ? undefined : { name: "", phone: "" })} />
                {passenger && <>
                  <Field label="Passenger name" value={passenger.name} maxLength={100}
                    onChangeText={name => change("passenger", { ...passenger, name })} />
                  <Field label="Passenger phone" keyboardType="phone-pad" value={passenger.phone} maxLength={25}
                    onChangeText={phone => change("passenger", { ...passenger, phone })} />
                </>}
              </View>
            </>}
            {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            <Button primary label={busy ? "Submitting…" : summary ? "Submit request" : "Review journey"}
              onPress={reviewOrSubmit} disabled={busy} />
            {summary && <Button label="Edit details" disabled={busy} onPress={() => {
              setSummary(undefined);
              setError("");
              top();
            }} />}
          </>}
        </View>
      </ScrollView>
    </View>
  );
}
