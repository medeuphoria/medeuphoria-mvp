// appointments.tsx

import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useColorScheme,
  View,
} from "react-native";
import AppointmentDetailsModal from "../../components/appointmentDetailsModal";
import AppointmentModal from "../../components/appointmentModal";
import { supabase } from "../../lib/supabase";

// Define comprehensive data types based on your database schema
type DoctorProfile = {
  id: string;
  first_name: string;
  last_name: string;
  specialty: string;
  biography: string;
  rating: number;
  practice_name: string;
  in_network: boolean;
  telemedicine_modes: string | null | undefined;
  consultation_fee: number;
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
  } | DoctorProfile | null;
};

// Type for passing data to the AppointmentModal for rescheduling
type RescheduleData = {
  appointment: Appointment;
  doctor: DoctorProfile;
} | null;

// New type for tab control
type AppointmentTab = 'upcoming' | 'past';

export default function AppointmentsScreen() {
  const router = useRouter();
  const scheme = useColorScheme();
  const dark = scheme === "dark";

  // State to control the active view: 'upcoming' or 'past'
  const [activeTab, setActiveTab] = useState<AppointmentTab>('upcoming');

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loadingAppointments, setLoadingAppointments] = useState(true);
  const [loadingDoctors, setLoadingDoctors] = useState(false);
  const [doctors, setDoctors] = useState<DoctorProfile[]>([]);

  // Modal States
  const [bookModalVisible, setBookModalVisible] = useState(false);
  const [detailsModalVisible, setDetailsModalVisible] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [rescheduleData, setRescheduleData] = useState<RescheduleData>(null);

  const [patientId, setPatientId] = useState<string | null>(null);

  // --- FETCH DOCTORS (with all required fields) ---
  const fetchDoctors = useCallback(async () => {
    setLoadingDoctors(true);
    try {
      const { data, error } = await supabase
        .from("doctors")
        .select(`
          id,
          first_name,
          last_name,
          specialty,
          biography,
          rating,
          practice_name,
          in_network,
          telemedicine_modes,
          consultation_fee
        `);
      if (error) {
        Alert.alert("Error", "Could not fetch doctors.");
        console.error("Doctor fetch error:", error);
      } else {
        setDoctors(data as DoctorProfile[]);
      }
    } finally {
      setLoadingDoctors(false);
    }
  }, []);

  // --- FETCH APPOINTMENTS ---
  const fetchUserData = useCallback(async (pId: string) => {
    setLoadingAppointments(true);
    try {
      // NOTE: Fetch ALL appointments now, and filter them for display later
      const { data: apptData, error: apptError } = await supabase
        .from("appointments")
        .select(
          `
            id,
            scheduled_at,
            type,
            status,
            doctor_id,
            doctors (
              first_name,
              last_name,
              specialty
            )
          `
        )
        .eq("patient_id", pId)
        .order("scheduled_at", { ascending: false });

      if (apptError) {
        setAppointments([]);
        console.error("Appointment fetch error:", apptError);
      } else {
        // Store all fetched appointments
        setAppointments(apptData as Appointment[]);
      }
    } catch (error: any) {
      Alert.alert("Error", "An unexpected error occurred during appointment fetching.");
      console.error(error);
    } finally {
      setLoadingAppointments(false);
    }
  }, []);

  // --- FETCH INITIAL DATA (PATIENT ID, THEN APPOINTMENTS & DOCTORS) ---
  useEffect(() => {
    async function initializeData() {
        // 1. Get Patient ID
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
            router.replace("/patientLogin");
            return;
        }

        const { data: patient, error: patientError } = await supabase
            .from("patients")
            .select("id")
            .eq("auth_id", user.id)
            .maybeSingle();

        if (patientError || !patient) {
            Alert.alert("Error", "Could not load patient profile.");
            return;
        }
        setPatientId(patient.id);

        // 2. Fetch all DOCTORS
        await fetchDoctors();

        // 3. Fetch ALL APPOINTMENTS
        await fetchUserData(patient.id);
    }

    initializeData();
  }, [router, fetchDoctors, fetchUserData]); // Added dependencies

  // --- HANDLERS ---

  // Success handler for all actions (Book, Cancel, Reschedule)
  const handleActionSuccess = () => {
    // We use the patientId state which should be set by now
    if (patientId) {
        setDetailsModalVisible(false);
        setBookModalVisible(false);
        setRescheduleData(null);
        fetchUserData(patientId); // Refresh the main appointment list
    }
  };

  const handleBookNew = async () => {
    // If doctors haven't finished loading, try again.
    if (doctors.length === 0) {
      await fetchDoctors();
    }
    setBookModalVisible(true);
  };

  const handleRescheduleStart = (appt: Appointment) => {
    // This lookup *now* relies on the doctors array being loaded in useEffect
    const doctor = doctors.find(d => d.id === appt.doctor_id);
    if (!doctor) {
        // This should not happen if useEffect runs correctly
        Alert.alert("Error", "Doctor profile data missing for rescheduling. Try refreshing.");
        return;
    }

    setRescheduleData({ appointment: appt, doctor });
    setDetailsModalVisible(false);
    setBookModalVisible(true);
  };

  // Handler for clicking an appointment card
  const handleCardPress = (appt: Appointment) => {
    // This lookup relies on the doctors array being loaded in useEffect
    const doctor = doctors.find(d => d.id === appt.doctor_id);

    if (!doctor) {
        Alert.alert("Error", "Doctor profile data not loaded. Please try again.");
        return;
    }

    // Attach the full doctor profile to the appointment object for the details modal
    const fullAppointment = {
        ...appt,
        doctors: doctor
    } as Appointment & { doctors: DoctorProfile };

    setSelectedAppointment(fullAppointment);
    setDetailsModalVisible(true);
  };

  // --- FILTERED APPOINTMENTS (The core logic for the new UI) ---
  const filteredAppointments = useMemo(() => {
    const now = new Date();

    if (activeTab === 'upcoming') {
      // Upcoming appointments: scheduled in the future AND not cancelled
      return appointments
        .filter(appt => new Date(appt.scheduled_at) > now && appt.status !== 'cancelled')
        .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()); // Ascending date order for upcoming
    } else {
      // Past appointments: scheduled in the past OR cancelled (regardless of date)
      return appointments
        .filter(appt => new Date(appt.scheduled_at) <= now || appt.status === 'cancelled')
        .sort((a, b) => new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime()); // Descending date order for past
    }
  }, [appointments, activeTab]);


  // --- COMPONENTS ---

  const AppointmentCard = ({ appt }: { appt: Appointment }) => {
    const date = new Date(appt.scheduled_at);
    const isFuture = date > new Date();
    const isPast = !isFuture;
    const isCancelled = appt.status === 'cancelled';
    const isCompleted = appt.status === 'completed';
    const isPending = appt.status === 'pending';
    
    // Determine card styling
    const cardStyle = [
      styles.appointmentCard,
      dark && styles.cardDark,
      (isCancelled || isCompleted) && styles.pastCard // Style past/cancelled appointments
    ];

    // Determine badge and color
    let badgeText: string;
    let badgeColor: string;
    if (isCancelled) {
      badgeText = "CANCELLED";
      badgeColor = "#dc3545"; // Red
    } else if (isCompleted) {
      badgeText = "COMPLETED";
      badgeColor = "#28a745"; // Green
    } else if (isPending) {
      badgeText = "PENDING";
      badgeColor = "#ffc107"; // Yellow/Orange
    } else {
      badgeText = appt.type === 'virtual' ? 'VIRTUAL' : 'PHYSICAL';
      badgeColor = "#1d6fa1";
    }

    return (
        <TouchableOpacity
            style={cardStyle}
            onPress={() => handleCardPress(appt)}
            // Only allow card press if not loading and a doctor exists. 
            // The modal handles status-based actions (reschedule/cancel)
            disabled={loadingDoctors || loadingAppointments} 
        >
            <View style={[styles.avatar, { backgroundColor: isCancelled ? "#888" : "#4f1fc0" }]}>
                <Text style={styles.avatarText}>{appt.doctors?.last_name?.[0] || "?"}</Text>
            </View>
            <View style={styles.apptDetailsContainer}>
                <Text style={[styles.apptDoctor, dark && styles.textLight]}>
                    Dr. {appt.doctors?.first_name} {appt.doctors?.last_name}
                </Text>
                <Text style={[styles.apptSpecialty, dark && styles.textMutedDark]}>
                    {appt.doctors?.specialty}
                </Text>
                <Text style={[styles.apptDate, dark && styles.textMutedDark, isPending && {color: '#ffc107', fontWeight: 'bold'}]}>
                    {isPending && isFuture ? 'Pending Confirmation' : date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
            </View>
            <View style={[styles.apptTypeBadge, {backgroundColor: badgeColor}]}>
                <Text style={styles.apptTypeText}>{badgeText}</Text>
            </View>
        </TouchableOpacity>
    );
  };
  
  // Tab component for toggling
  const TabBar = () => (
    <View style={[styles.tabContainer, dark && styles.tabContainerDark]}>
      <TouchableOpacity
        style={[styles.tabButton, activeTab === 'upcoming' && styles.tabActive]}
        onPress={() => setActiveTab('upcoming')}
      >
        <Text style={[styles.tabText, activeTab === 'upcoming' && styles.tabTextActive, dark && styles.tabTextDark]}>
          Upcoming
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.tabButton, activeTab === 'past' && styles.tabActive]}
        onPress={() => setActiveTab('past')}
      >
        <Text style={[styles.tabText, activeTab === 'past' && styles.tabTextActive, dark && styles.tabTextDark]}>
          Past
        </Text>
      </TouchableOpacity>
    </View>
  );

  // --- RENDER ---
  return (
    <SafeAreaView style={[styles.container, dark && styles.containerDark]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={28} color={dark ? "#fff" : "#111"} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, dark && styles.textLight]}>
          My Appointments
        </Text>
        <TouchableOpacity style={styles.bookBtn} onPress={handleBookNew}>
          {loadingDoctors ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <>
              <Ionicons name="add-circle-outline" size={24} color="#fff" />
              <Text style={styles.bookBtnText}>Book New</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      <TabBar />

      {loadingAppointments || loadingDoctors ? (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color="#4f1fc0" />
          <Text style={[styles.textLight, { marginTop: 10, color: dark ? '#fff' : '#111' }]}>Loading appointments...</Text>
        </View>
      ) : filteredAppointments.length === 0 ? (
        <Text style={[styles.sectionMuted, dark && styles.textMutedDark, { paddingHorizontal: 18, marginTop: 20 }]}>
          You don't have any {activeTab} appointments.
        </Text>
      ) : (
        <FlatList
          data={filteredAppointments}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <AppointmentCard appt={item} />}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          style={{ marginTop: 10, paddingHorizontal: 18 }}
          contentContainerStyle={{ paddingBottom: 20 }}
        />
      )}

      {/* MODAL 1: BOOK NEW APPOINTMENT (or RESCHEDULE) */}
      {patientId && (
        <Modal
          animationType="slide"
          transparent={true}
          visible={bookModalVisible}
          onRequestClose={() => {
              setBookModalVisible(false);
              setRescheduleData(null);
          }}
        >
          <AppointmentModal
            visible={bookModalVisible}
            onClose={() => {
                setBookModalVisible(false);
                setRescheduleData(null);
            }}
            doctors={doctors}
            patientId={patientId}
            onAppointmentBooked={handleActionSuccess}
            rescheduleData={rescheduleData}
          />
        </Modal>
      )}

      {/* MODAL 2: APPOINTMENT DETAILS/MANAGE */}
      {selectedAppointment && patientId && (
        <Modal
          animationType="fade"
          transparent={true}
          visible={detailsModalVisible}
          onRequestClose={() => setDetailsModalVisible(false)}
        >
          <AppointmentDetailsModal
            visible={detailsModalVisible}
            onClose={() => setDetailsModalVisible(false)}
            // Ensure the doctor data is the full profile before passing
            appointment={selectedAppointment as Appointment & { doctors: DoctorProfile }}
            onActionSuccess={handleActionSuccess}
            onReschedule={handleRescheduleStart}
          />
        </Modal>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f6f9fb" },
  containerDark: { backgroundColor: "#0b1220" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 40,
    paddingHorizontal: 18,
    paddingBottom: 20,
  },
  headerTitle: { fontSize: 22, fontWeight: "bold" },
  backBtn: { padding: 8 },
  bookBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#4f1fc0",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
  },
  bookBtnText: { color: "#fff", fontSize: 14, fontWeight: "bold", marginLeft: 5 },
  loaderContainer: { flex: 1, justifyContent: "center", alignItems: "center", marginTop: 50 },
  sectionMuted: { color: "#666", marginTop: 10, textAlign: "center" },

  // --- New Tab Bar Styles ---
  tabContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginHorizontal: 18,
    padding: 3,
    backgroundColor: '#e0e0e0', // Light grey background for tabs
    borderRadius: 8,
    marginBottom: 10,
  },
  tabContainerDark: {
    backgroundColor: '#1d2a3d',
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 6,
  },
  tabActive: {
    backgroundColor: '#fff', // White for active tab
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  tabText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#4f1fc0', // Main color for inactive text
  },
  tabTextActive: {
    color: '#4f1fc0', // Main color for active text
  },
  tabTextDark: {
    color: '#ccc', // Lighter text for dark mode inactive
  },

  // --- Appointment Card Styles ---
  appointmentCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 15,
    backgroundColor: "#fff",
    borderRadius: 12,
    marginBottom: 10,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  cardDark: { backgroundColor: "#131c2d" },
  pastCard: { opacity: 0.7 }, // Use opacity to visually distinguish past/cancelled
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ccc",
  },
  avatarText: { color: "#fff", fontWeight: "bold", fontSize: 18 },
  apptDetailsContainer: { flex: 1, marginLeft: 15 },
  apptDoctor: { fontSize: 16, fontWeight: "700", color: "#111" },
  apptSpecialty: { fontSize: 13, color: "#666" },
  apptDate: { fontSize: 12, color: "#666", marginTop: 4 },
  apptTypeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  apptTypeText: { color: "#fff", fontSize: 10, fontWeight: "bold", textTransform: "uppercase" },
  textLight: { color: "#fff" },
  textMutedDark: { color: "#aaa" },
});