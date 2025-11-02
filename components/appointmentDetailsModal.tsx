// components/AppointmentDetailsModal.tsx

import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Platform,
    StyleSheet,
    Text,
    TouchableOpacity,
    useColorScheme,
    View
} from "react-native";
import { supabase } from "../lib/supabase";

// Re-defining shared types for clarity
type DoctorProfile = {
  id: string; 
  first_name: string;
  last_name: string;
  specialty: string;
  telemedicine_modes: string | null | undefined; 
  in_network: boolean;
  biography: string;
  rating: number;
  practice_name: string;
  consultation_fee: number;
};

type Appointment = {
  id: string;
  scheduled_at: string;
  type: "virtual" | "physical";
  status: 'booked' | 'cancelled' | 'completed' | 'pending';
  doctor_id: string;
  meeting_url: string | null; // Added meeting_url
  doctors: DoctorProfile; 
};

type Props = {
  visible: boolean;
  onClose: () => void;
  appointment: Appointment;
  onActionSuccess: () => void;
  onReschedule: (appt: Appointment) => void;
  // NEW PROP: Receive the join handler from the parent
  onJoinConsultation: (meetingUrl: string | null) => void; 
};

const AppointmentDetailsModal: React.FC<Props> = ({
  visible,
  onClose,
  appointment,
  onActionSuccess,
  onReschedule,
  onJoinConsultation, // Destructure new prop
}) => {
  const scheme = useColorScheme();
  const dark = scheme === "dark";
  const [loading, setLoading] = useState(false);

  const doctor = appointment.doctors;
  const date = new Date(appointment.scheduled_at);
  const formattedDate = date.toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });
  const formattedTime = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const apptType = appointment.type === 'virtual' ? 'Virtual Consultation' : 'In-Person Visit';
  const isFuture = date > new Date();
  const isVirtualBooked = appointment.type === 'virtual' && appointment.status === 'booked' && isFuture;


  // --- HANDLERS ---
  
  // (handleCancelAppointment and confirmCancel remain the same)
  const handleCancelAppointment = () => {
    Alert.alert(
      "Confirm Cancellation",
      "Are you sure you want to cancel this appointment? This action cannot be undone.",
      [
        { text: "No", style: "cancel" },
        { text: "Yes", onPress: confirmCancel },
      ]
    );
  };

  const confirmCancel = async () => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from('appointments')
        .update({ status: 'cancelled' })
        .eq('id', appointment.id);

      if (error) throw error;

      Alert.alert("Success", "Appointment successfully cancelled.");
      onActionSuccess(); 
    } catch (err: any) {
      Alert.alert("Error", "Could not cancel appointment: " + err.message);
    } finally {
      setLoading(false);
    }
  };
  
  const handleReschedulePress = () => {
      onClose(); 
      onReschedule(appointment);
  };

  // --- NEW: Join Consultation Handler ---
  const handleJoinPress = () => {
      onJoinConsultation(appointment.meeting_url);
  };


  if (!visible) return null;

  return (
    <View style={styles.modalContainer}>
      <TouchableOpacity 
        style={styles.backdrop} 
        onPress={onClose} 
        activeOpacity={1}
      />
      <View style={[styles.sheet, dark && styles.sheetDark]}>
        {/* Header */}
        <View style={styles.sheetHeader}>
          <Text style={[styles.sheetTitle, dark && styles.textLight]}>
              Appointment Details
          </Text>
          <TouchableOpacity onPress={onClose} style={styles.icBtn}>
            <Ionicons name="close" size={22} color={dark ? "#fff" : "#333"} />
          </TouchableOpacity>
        </View>

        {/* Doctor Info */}
        {/* ... (Doctor Info section remains the same) */}
        <View style={styles.detailSection}>
            <Text style={[styles.detailDoctor, dark && styles.textLight]}>
                Dr. {doctor.first_name} {doctor.last_name}
            </Text>
            <Text style={[styles.detailText, dark && styles.textMutedDark]}>
                Specialty: {doctor.specialty}
            </Text>
            <Text style={[styles.detailText, dark && styles.textMutedDark]}>
                Practice: {doctor.practice_name}
            </Text>
        </View>

        {/* Appointment Info */}
        <View style={styles.detailSection}>
            <Text style={[styles.detailTitle, dark && styles.textLight]}>Time & Type</Text>
            <Text style={[styles.detailText, dark && styles.textLight]}>
                <Ionicons name="calendar-outline" size={16} color={dark ? "#fff" : "#333"} /> {formattedDate} at {formattedTime}
            </Text>
            <Text style={[styles.detailText, dark && styles.textLight]}>
                <Ionicons name={appointment.type === 'virtual' ? "videocam-outline" : "location-outline"} size={16} color={dark ? "#fff" : "#333"} /> {apptType}
            </Text>
            <Text style={[styles.detailText, dark && styles.textMutedDark, {marginTop: 5, fontWeight: 'bold'}]}>
                Status: {appointment.status.toUpperCase()}
            </Text>
        </View>
        
        {/* Actions (Join/Reschedule/Cancel) */}
        {isFuture && appointment.status === 'booked' && (
            <View style={styles.actionContainer}>
                {/* NEW: Join Consultation Button (Virtual only) */}
                {isVirtualBooked && (
                    <TouchableOpacity style={styles.joinBtn} onPress={handleJoinPress} disabled={loading}>
                        <Ionicons name="videocam" size={18} color="#fff" />
                        <Text style={styles.joinBtnText}>Join</Text>
                    </TouchableOpacity>
                )}

                {/* Reschedule Button */}
                <TouchableOpacity style={styles.rescheduleBtn} onPress={handleReschedulePress} disabled={loading}>
                    <Text style={styles.rescheduleBtnText}>Reschedule</Text>
                </TouchableOpacity>

                {/* Cancel Button */}
                <TouchableOpacity 
                    style={styles.cancelBtn} 
                    onPress={handleCancelAppointment}
                    disabled={loading}
                >
                    {loading ? (
                        <ActivityIndicator size="small" color="#fff" />
                    ) : (
                        <Text style={styles.cancelBtnText}>Cancel</Text>
                    )}
                </TouchableOpacity>
            </View>
        )}
      </View>
    </View>
  );
};

// --- Styles 
const styles = StyleSheet.create({
  modalContainer: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { flex: 1, backgroundColor: "#00000066", position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  sheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    maxHeight: '60%',
    paddingBottom: Platform.OS === 'ios' ? 30 : 10,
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
  detailSection: {
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#e6edf3",
  },
  detailTitle: { fontSize: 16, fontWeight: '700', marginBottom: 5 },
  detailDoctor: { fontSize: 18, fontWeight: 'bold', marginBottom: 5 },
  detailText: { fontSize: 14, marginTop: 2 },
  actionContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 20,
  },
  
  // NEW: Join Button in Modal
  joinBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 15,
    borderRadius: 10,
    backgroundColor: '#28a745', // Green for Join
    marginRight: 5,
  },
  joinBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
    marginLeft: 5,
  },
  
  // Existing Buttons
  rescheduleBtn: {
    flex: 1,
    padding: 15,
    borderRadius: 10,
    backgroundColor: '#1d6fa1',
    alignItems: 'center',
    marginHorizontal: 5,
  },
  rescheduleBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
  },
  cancelBtn: {
    flex: 1,
    padding: 15,
    borderRadius: 10,
    backgroundColor: '#dc3545',
    alignItems: 'center',
    marginLeft: 5,
  },
  cancelBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
  },
  textLight: { color: "#fff" },
  textMutedDark: { color: "#aaa" },
});

export default AppointmentDetailsModal;