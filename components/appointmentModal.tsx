// components/appointmentModal.tsx

import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  FlatList,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useColorScheme,
  View,
} from "react-native";
import { supabase } from "../lib/supabase";

// --- Data types ---
type Doctor = {
  id: string;
  first_name: string;
  last_name: string;
  specialty: string;
  in_network: boolean;
  telemedicine_modes: "virtual" | "physical" | "both" | string | null | undefined;
  biography: string;
  rating: number;
  practice_name: string;
  consultation_fee: number;
};

type AvailableSlot = {
  slot_start_time: string;
  slot_end_time: string;
};

type Appointment = {
  id: string;
  scheduled_at: string;
  type: "virtual" | "physical";
  status: 'booked' | 'cancelled' | 'completed' | 'pending';
  doctor_id: string;
  doctors: {
    first_name: string;
    last_name: string;
    specialty: string;
  } | null;
};

// --- NEW TYPE for Reschedule Data ---
type RescheduleData = {
    appointment: Appointment;
    doctor: Doctor;
} | null;
// ------------------------------------

type Props = {
  visible: boolean;
  onClose: () => void;
  doctors: Doctor[];
  patientId: string | null;
  onAppointmentBooked: () => void;
  // <--- NEW PROP to handle rescheduling from the parent screen ---
  rescheduleData: RescheduleData;
  // ---------------------------------------------------------------
};

// --- Helper for Day Generation (Keep as is) ---
const generateNextSevenDays = () => {
  const days = [];
  for (let i = 0; i < 7; i++) {
    const date = new Date();
    date.setDate(date.getDate() + i);
    days.push(date);
  }
  return days;
};
const NEXT_7_DAYS = generateNextSevenDays();

export default function AppointmentModal({
  visible,
  onClose,
  doctors,
  patientId,
  onAppointmentBooked,
  rescheduleData, // <--- Destructure new prop
}: Props) {
  const scheme = useColorScheme();
  const dark = scheme === "dark";

  // --- State Variables ---
  const [availableSlots, setAvailableSlots] = useState<AvailableSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [loadingBooking, setLoadingBooking] = useState(false);
  
  const [query, setQuery] = useState("");
  const [filterInNetwork, setFilterInNetwork] = useState(false);
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  // steps: search -> mode -> book -> confirm
  const [step, setStep] = useState<"search" | "mode" | "book" | "confirm">("search");
  const [selectedSlot, setSelectedSlot] = useState<AvailableSlot | null>(null);
  const [appointmentType, setAppointmentType] = useState<"virtual" | "physical" | null>(null);
  
  // Day Selection State
  const [selectedDate, setSelectedDate] = useState<Date>(NEXT_7_DAYS[0]);
  const [availableDays] = useState<Date[]>(NEXT_7_DAYS);

  // Animation
  const fade = useMemo(() => new Animated.Value(0), []);


  // --- Filter doctors (Keep as is) ---
  const filteredDoctors = useMemo(() => {
    const q = query.trim().toLowerCase();
    const doctorList = Array.isArray(doctors) ? doctors : [];
    
    return doctorList.filter((d) => {
      if (filterInNetwork && !d.in_network) return false;
      if (!q) return true;
      const fullName = `${d.first_name} ${d.last_name}`.toLowerCase();
      return fullName.includes(q) || d.specialty.toLowerCase().includes(q);
    });
  }, [query, filterInNetwork, doctors]);


  // --- EFFECT TO HANDLE INITIALIZATION/RESET ---
  useEffect(() => {
    if (visible) {
      Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true }).start();
      
      // 1. RESCHEDULE INITIALIZATION LOGIC
      if (rescheduleData) {
        setSelectedDoctor(rescheduleData.doctor);
        setAppointmentType(rescheduleData.appointment.type);
        setStep("book"); // Skip search/mode steps
        
        // Set the currently booked day as the initial selected date
        const currentApptDate = new Date(rescheduleData.appointment.scheduled_at);
        setSelectedDate(currentApptDate);
      } else {
        // 2. NEW BOOKING RESET LOGIC
        setQuery("");
        setFilterInNetwork(false);
        setSelectedDoctor(null);
        setSelectedSlot(null);
        setStep("search");
        setAppointmentType(null);
        setAvailableSlots([]);
        setSelectedDate(NEXT_7_DAYS[0]);
      }
    } else {
      // Reset only when closing the modal completely
      Animated.timing(fade, { toValue: 0, duration: 180, useNativeDriver: true }).start(() => {
        // Full reset only needed if we aren't immediately reopening for reschedule 
        // (but since the parent handles the state, we rely on the next `visible: true` to reset)
      });
    }
  }, [visible, fade, rescheduleData]);
  
  // --- Doctor selection for booking ---
  function handleSelectDoctor(d: Doctor) {
    setSelectedDoctor(d);
    setSelectedSlot(null);
    setAppointmentType(null);

    // This logic relies on telemedicine_modes being correctly fetched from the parent
    const rawMode = d.telemedicine_modes ?? '';
    const cleanMode = String(rawMode).toLowerCase().trim();
    
    if (cleanMode === "both") {
      setStep("mode");
    } else if (cleanMode === "virtual" || cleanMode === "physical") {
      const type: "virtual" | "physical" = 
          cleanMode === "virtual" ? "virtual" : "physical";
      
      setAppointmentType(type);
      setStep("book");
    } else {
      Alert.alert(
          "Configuration Error", 
          `Doctor's appointment mode is invalid or missing. Value: "${rawMode}". Please check your Supabase data.`
      );
      setStep("search");
    }
  }
  
  // --- Fetch available slots from RPC (Keep as is) ---
async function fetchAvailableSlots(date: Date) {
  if (!selectedDoctor) return;

  setSelectedSlot(null);
  setLoadingSlots(true);
  try {
    const p_date = date.toISOString().split("T")[0]; // yyyy-mm-dd

    // Determine if selected date is today
    const isToday = date.toDateString() === new Date().toDateString();

    // Pass current UTC time only if today, else explicitly pass null
    const p_now_utc = isToday ? new Date().toISOString() : null;

    const { data: slots, error } = await supabase.rpc("get_available_slots", {
      p_date,
      p_doctor_id: selectedDoctor.id,
      p_current_time_utc: p_now_utc,
    });

    if (error) {
      console.error("RPC error fetching slots:", error);
      throw error;
    }

    const formattedSlots: AvailableSlot[] =
      slots?.map((slot: any) => ({
        slot_start_time: slot.slot_start_time,
        slot_end_time: slot.slot_end_time,
      })) || [];

    setAvailableSlots(formattedSlots);
  } catch (err: any) {
    console.error("Error fetching slots:", err);
    Alert.alert("Error", "Could not fetch available slots.");
    setAvailableSlots([]);
  } finally {
    setLoadingSlots(false);
  }
}


  // Effect to re-fetch slots whenever selectedDate or selectedDoctor changes
  useEffect(() => {
    // Only fetch slots if we are in the 'book' step
    if (selectedDoctor && step === "book") {
      fetchAvailableSlots(selectedDate);
    }
  }, [selectedDoctor, selectedDate, step]);


  // --- Explicit slot selection handler (Keep as is)
  const handleSelectSlot = (slot: AvailableSlot) => {
    if (selectedSlot?.slot_start_time === slot.slot_start_time) {
      setSelectedSlot(null); // Deselect
    } else {
      setSelectedSlot(slot); // Select
    }
  };
  
  // --- Handle day selection (Keep as is)
  const handleSelectDate = (date: Date) => {
    setSelectedDate(date);
  }

  // --- Confirm booking/reschedule (Database Insertion/Update) ---
  async function handleConfirmBooking() {
    if (!selectedDoctor || !selectedSlot || !patientId || !appointmentType) {
      Alert.alert("Booking Error", "Missing required information.");
      return;
    }

    setLoadingBooking(true);
    try {
      const scheduledAt = selectedSlot.slot_start_time;
      // <--- Use rescheduleData to determine flow ---
      const isRescheduling = !!rescheduleData; 

      if (isRescheduling) {
        // --- 1. RESCHEDULE (UPDATE)
        const { error: apptErr } = await supabase.from("appointments").update({
          scheduled_at: scheduledAt,
          status: "booked", 
          type: appointmentType, 
        })
        .eq('id', rescheduleData!.appointment.id); 

        if (apptErr) throw apptErr;

      } else {
        // --- 2. NEW BOOKING (INSERT)
        const { error: apptErr } = await supabase.from("appointments").insert({
          patient_id: patientId,
          doctor_id: selectedDoctor.id,
          scheduled_at: scheduledAt,
          type: appointmentType,
          status: "booked",
        });

        if (apptErr) throw apptErr;
      }

      // 3. Format and Alert
      const startTime = new Date(scheduledAt);
      const formattedDate = startTime.toLocaleDateString();
      const formattedTime = startTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

      Alert.alert(
        isRescheduling ? "Reschedule Confirmed" : "Booking Confirmed",
        `${isRescheduling ? 'Rescheduled' : 'Booked'} with Dr. ${selectedDoctor.last_name} on ${formattedDate} at ${formattedTime}.`
      );

      // 4. Complete and Refresh
      setStep("confirm");
      onAppointmentBooked(); 
      setTimeout(() => onClose(), 1500);

    } catch (err: any) {
      Alert.alert("Action Failed", err.message || "An unexpected issue occurred.");
    } finally {
      setLoadingBooking(false);
    }
  }

  // --- Helper Functions ---
  const formatDate = (date: Date) => {
    const today = new Date();
    const tomorrow = new Date();
    tomorrow.setDate(today.getDate() + 1);

    if (date.toDateString() === today.toDateString()) return "Today";
    if (date.toDateString() === tomorrow.toDateString()) return "Tomorrow";
    
    return date.toLocaleDateString('en-US', { weekday: 'short' });
  };
  
  const formatMonthDay = (date: Date) => {
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };
  
  const getStepTitle = () => {
    switch (step) {
      case "search":
        return "Find a Doctor";
      case "mode":
        return "Choose Type";
      case "book":
        return rescheduleData ? "Select New Time" : "Select Day & Time";
      case "confirm":
        return rescheduleData ? "Reschedule Confirmed" : "Booking Confirmed";
      default:
        return "Book Appointment";
    }
  };

  const DoctorRow = ({ d }: { d: Doctor }) => {
      const rawMode = d.telemedicine_modes ?? '';
      const cleanMode = String(rawMode).toLowerCase().trim();

      const modeDisplay = 
          cleanMode === "both"
              ? "Virtual & In-Person"
              : cleanMode === "virtual"
              ? "Virtual only"
              : cleanMode === "physical"
              ? "In-Person only"
              : "Mode Error"; 

      return (
          <TouchableOpacity
              style={[styles.docRow, dark && styles.docRowDark]}
              onPress={() => handleSelectDoctor(d)}
          >
              <View style={[styles.avatar, { backgroundColor: "#4f1fc0" }]}>
                  <Text style={styles.avatarText}>{d.last_name?.[0] || "D"}</Text>
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={[styles.docName, dark && styles.textLight]} numberOfLines={1}>
                      {`Dr. ${d.first_name} ${d.last_name}`}
                  </Text>
                  <Text style={[styles.docSpec, dark && styles.textMutedDark]}>{d.specialty}</Text>
                  <Text style={[styles.docSpec, dark && styles.textMutedDark]}>
                      {modeDisplay}
                  </Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                  <View
                      style={[
                          styles.networkBadge,
                          d.in_network ? styles.inNetworkBadge : styles.outOfNetworkBadge,
                      ]}
                  >
                      <Text style={styles.networkText}>{d.in_network ? "In Network" : "Out of Network"}</Text>
                  </View>
              </View>
          </TouchableOpacity>
      );
  };
  
  const handleBack = () => {
    // If rescheduling, backing out closes the modal completely
    if (rescheduleData) {
        onClose();
    } else if (step === "mode") {
        setStep("search");
    } else if (step === "book") {
        // If doctor only offers one mode, go back to search, otherwise go to mode selection
        const rawMode = selectedDoctor?.telemedicine_modes ?? '';
        const cleanMode = String(rawMode).toLowerCase().trim();
        
        if (cleanMode === "both") {
            setStep("mode");
        } else {
            setStep("search");
        }
    }
    // No action for search/confirm
  }


  // --- RENDER ---
  return (
    <View style={styles.modalContainer}>
      <Animated.View style={[styles.backdrop, { opacity: fade }]} />
      <View style={[styles.sheet, dark && styles.sheetDark]}>
        {/* Header */}
        <View style={styles.sheetHeader}>
          <Text style={[styles.sheetTitle, dark && styles.textLight]}>{getStepTitle()}</Text>
          <TouchableOpacity onPress={onClose} style={styles.icBtn}>
            <Ionicons name="close" size={22} color={dark ? "#fff" : "#333"} />
          </TouchableOpacity>
        </View>
        
        {/* --- CONTENT --- */}
        <View style={{ flex: 1 }}>
                
            {/* Step: Search */}
            {step === "search" && (
                <View style={{ paddingHorizontal: 18, paddingBottom: 12 }}>
                    <TextInput
                        placeholder="Search doctors by name or specialty"
                        placeholderTextColor={dark ? "#ccc" : "#757575"}
                        value={query}
                        onChangeText={setQuery}
                        style={[styles.searchInput, dark && styles.inputDark]}
                        autoCorrect={false}
                        autoCapitalize="words"
                    />
                    <View style={styles.rowFilters}>
                        <View style={{ flexDirection: "row", alignItems: "center" }}>
                            <TouchableOpacity
                                onPress={() => setFilterInNetwork((s) => !s)}
                                style={[styles.checkbox, filterInNetwork && styles.checkboxActive]}
                            >
                                {filterInNetwork ? <Ionicons name="checkmark" size={14} color="#fff" /> : null}
                            </TouchableOpacity>
                            <Text style={[styles.filterLabel, dark && styles.textMutedDark]}>In-Network only</Text>
                        </View>
                        <Text style={[styles.smallMuted, dark && styles.textMutedDark]}>
                            Showing {filteredDoctors.length} results
                        </Text>
                    </View>
                    <FlatList
                        data={filteredDoctors}
                        keyExtractor={(item) => item.id}
                        style={{ marginTop: 8, maxHeight: 560 }}
                        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
                        renderItem={({ item }) => <DoctorRow d={item} />}
                        ListEmptyComponent={() => (
                            <Text style={[styles.smallMuted, { textAlign: "center", marginTop: 20 }]}>
                                No doctors found.
                            </Text>
                        )}
                    />
                </View>
            )}

            {/* Step: Choose mode */}
            {step === "mode" && selectedDoctor && (
                <View style={{ paddingHorizontal: 18, flex: 1 }}>
                    <Text style={[styles.sectionTitle, dark && styles.textLight]}>Choose Appointment Type</Text>
                    <TouchableOpacity
                        style={[styles.modeBtn, dark && styles.modeBtnDark]}
                        onPress={() => {
                            setAppointmentType("virtual");
                            setStep("book");
                        }}
                    >
                        <Text style={[styles.modeBtnText, dark && styles.modeBtnTextDark]}>💻 Virtual Consultation</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.modeBtn, dark && styles.modeBtnDark]}
                        onPress={() => {
                            setAppointmentType("physical");
                            setStep("book");
                        }}
                    >
                        <Text style={[styles.modeBtnText, dark && styles.modeBtnTextDark]}>📍 In-Person Visit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.ghostBtn} onPress={handleBack}>
                        <Text style={[styles.ghostBtnText, dark && styles.textMutedDark]}>Back</Text>
                    </TouchableOpacity>
                </View>
            )}

            {/* Step: Book */}
            {step === "book" && selectedDoctor && (
                <View style={{ paddingHorizontal: 18, flex: 1 }}>
                    <View style={styles.selectedHeader}>
                        <Text style={[styles.docName, dark && styles.textLight]}>
                            {`Dr. ${selectedDoctor.first_name} ${selectedDoctor.last_name}`}
                            {rescheduleData && <Text style={{fontWeight: '400', color: '#ffc107'}}> (Rescheduling)</Text>}
                        </Text>
                        <Text style={[styles.docSpec, dark && styles.textMutedDark]}>
                            {selectedDoctor.specialty}
                        </Text>
                    </View>
                    
                    {/* Day Selection Row */}
                    <Text style={[styles.sectionTitle, dark && styles.textLight]}>Select a Day</Text>
                    <FlatList
                        data={availableDays}
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        keyExtractor={(item) => item.toDateString()}
                        style={{ marginBottom: 12 }}
                        renderItem={({ item }) => (
                            <TouchableOpacity
                                style={[
                                    styles.dayBtn,
                                    selectedDate.toDateString() === item.toDateString() && styles.daySelected,
                                    dark && styles.dayBtnDark,
                                ]}
                                onPress={() => handleSelectDate(item)}
                            >
                                <Text style={[styles.dayText, selectedDate.toDateString() === item.toDateString() && styles.dayTextSelected]}>
                                    {formatDate(item)}
                                </Text>
                                <Text style={[styles.dayDate, selectedDate.toDateString() === item.toDateString() && styles.dayTextSelected]}>
                                    {formatMonthDay(item)}
                                </Text>
                            </TouchableOpacity>
                        )}
                    />

                    <Text style={[styles.sectionTitle, dark && styles.textLight]}>
                        Available Slots for {formatMonthDay(selectedDate)}
                    </Text>
                    {loadingSlots ? (
                        <ActivityIndicator size="small" color="#4f1fc0" style={{ marginTop: 10 }} />
                    ) : (
                        <FlatList
                            data={availableSlots}
                            keyExtractor={(item) => item.slot_start_time}
                            numColumns={2}
                            columnWrapperStyle={{ justifyContent: "space-between" }}
                            renderItem={({ item }) => (
                                <TouchableOpacity
                                    style={[
                                        styles.slotBtn,
                                        selectedSlot?.slot_start_time === item.slot_start_time && styles.slotSelected,
                                        dark && styles.slotBtnDark,
                                    ]}
                                    onPress={() => handleSelectSlot(item)}
                                >
                                    <Text
                                        style={[
                                            styles.slotText,
                                            selectedSlot?.slot_start_time === item.slot_start_time && styles.slotTextSelected,
                                            dark && styles.textLight
                                        ]}
                                    >
                                        {new Date(item.slot_start_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} -{" "}
                                        {new Date(item.slot_end_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                    </Text>
                                </TouchableOpacity>
                            )}
                            ListEmptyComponent={
                                <Text style={[styles.smallMuted, { textAlign: "center", marginTop: 20 }]}>
                                    No available slots for this doctor on this day.
                                </Text>
                            }
                        />
                    )}
                    
                    <TouchableOpacity
                        style={[
                            styles.confirmBtn,
                            (!selectedSlot || loadingBooking || !appointmentType) && styles.confirmBtnDisabled
                        ]}
                        onPress={handleConfirmBooking}
                        disabled={!selectedSlot || loadingBooking || !appointmentType}
                    >
                        {loadingBooking ? 
                            <ActivityIndicator color="#fff" /> : 
                            <Text style={styles.confirmBtnText}>{rescheduleData ? 'Confirm Reschedule' : 'Confirm Booking'}</Text>}
                    </TouchableOpacity>
                    
                    <TouchableOpacity style={styles.ghostBtn} onPress={handleBack}>
                        <Text style={[styles.ghostBtnText, dark && styles.textMutedDark]}>{rescheduleData ? 'Cancel Reschedule' : 'Back to search'}</Text>
                    </TouchableOpacity>
                </View>
            )}

            {/* Step: Confirmation */}
            {step === "confirm" && selectedDoctor && selectedSlot && (
                <View style={styles.confirmContainer}>
                    <Ionicons name="checkmark-circle" size={84} color="#28a745" />
                    <Text style={[styles.confirmTitle, dark && styles.textLight]}>{rescheduleData ? "Reschedule Confirmed" : "Appointment Confirmed"}</Text>
                    <Text style={[styles.smallMuted, { textAlign: "center", marginTop: 8 }]}>
                        Your appointment with Dr. {selectedDoctor.last_name} is booked for{" "}
                        {new Date(selectedSlot.slot_start_time).toLocaleDateString()} at{" "}
                        {new Date(selectedSlot.slot_start_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.
                    </Text>
                    <Text style={[styles.smallMuted, { textAlign: "center" }]}>
                        Type: {appointmentType === "virtual" ? "Virtual Consultation" : "In-Person Visit"}
                    </Text>
                </View>
            )}
        </View>
      </View>
    </View>
  );
}

// --- Styles 
const styles = StyleSheet.create({
  modalContainer: { flex: 1 },
  backdrop: {
    flex: 1,
    backgroundColor: "#00000066",
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  sheet: {
    marginTop: Platform.OS === "ios" ? 80 : 60,
    backgroundColor: "#fff",
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    flex: 1,
    overflow: "hidden",
  },
  sheetDark: { backgroundColor: "#0b1220" },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 18,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#e6edf3",
  },
  sheetTitle: { fontSize: 20, fontWeight: "700" },
  icBtn: { padding: 8, borderRadius: 8 },
  
  searchInput: {
    backgroundColor: "#f1f5f9",
    padding: 12,
    borderRadius: 12,
    fontSize: 15,
    borderWidth: 1,
    borderColor: "#e6edf3",
  },
  inputDark: { backgroundColor: "#ffffff22", borderColor: "#8694a1ff", color: "#fff" },
  rowFilters: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12 },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1, borderColor: "#cfd8e3", alignItems: "center", justifyContent: "center" },
  checkboxActive: { backgroundColor: "#1d6fa1", borderColor: "#1d6fa1" },
  filterLabel: { fontSize: 14, marginLeft: 8, color: "#555" },
  smallMuted: { fontSize: 12, color: "#666" },
  docRow: { flexDirection: "row", alignItems: "center", padding: 12, borderRadius: 12, backgroundColor: "#fff", shadowColor: "#000", shadowOpacity: 0.06, shadowRadius: 6, elevation: 2 },
  docRowDark: { backgroundColor: "#13133866" },
  avatar: { width: 54, height: 54, borderRadius: 100, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontWeight: "700", fontSize: 18 },
  docName: { fontSize: 16, fontWeight: "700" },
  docSpec: { fontSize: 13, color: "#666", marginTop: 2 },
  networkBadge: { paddingVertical: 4, paddingHorizontal: 8, borderRadius: 8 },
  inNetworkBadge: { backgroundColor: "#4f1fc0" },
  outOfNetworkBadge: { backgroundColor: "#dc3545" },
  networkText: { color: "#fff", fontWeight: "700", fontSize: 11 },
  selectedHeader: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#eef3f8", marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: "700", marginTop: 10, marginBottom: 8 },
  
  dayBtn: {
    width: 80, 
    paddingVertical: 10,
    paddingHorizontal: 5, 
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    marginRight: 8,
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  dayBtnDark: {
    backgroundColor: '#1c1c2e',
    borderColor: '#33334d',
  },
  daySelected: {
    backgroundColor: "#4f1fc0",
    borderColor: "#4f1fc0",
  },
  dayText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#333',
  },
  dayDate: {
    fontSize: 11,
    color: '#666',
    marginTop: 2,
  },
  dayTextSelected: {
    color: "#fff",
  },
  
  slotBtn: { padding: 10, borderRadius: 8, borderWidth: 1, borderColor: "#e0e0e0", marginBottom: 8, width: "48%", alignItems: "center" },
  slotBtnDark: { borderColor: "#333" },
  slotSelected: { backgroundColor: "#4f1fc0", borderColor: "#4f1fc0" },
  slotText: { fontSize: 14, color: '#333' },
  slotTextSelected: { color: "#fff", fontWeight: "700" },
  confirmBtn: { marginTop: 14, padding: 14, borderRadius: 12, backgroundColor: "#4f1fc0", alignItems: "center" },
  confirmBtnDisabled: { backgroundColor: "#888" },
  confirmBtnText: { color: "#fff", fontWeight: "700" },
  ghostBtn: { marginTop: 12, alignSelf: "center" },
  ghostBtnText: { color: "#4f1fc0" },
  modeBtn: { padding: 14, borderRadius: 12, borderWidth: 1, borderColor: "#4f1fc0", marginVertical: 8 },
  modeBtnDark: { borderColor: "#fff" },
  modeBtnText: { fontSize: 16, textAlign: "center" },
  modeBtnTextDark: { color: "#fff" },
  confirmContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  confirmTitle: { fontSize: 20, fontWeight: "700", marginTop: 18 },
  textLight: { color: "#fff" },
  textMutedDark: { color: "#aaa" },
});