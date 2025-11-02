// components/DoctorAppointmentDetailsModal.tsx - Enhanced with Agora Join Logic

import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { supabase } from "../lib/supabase";

type Appointment = {
    id: string;
    scheduled_at: string;
    type: string;
    status: string;
    meeting_url: string | null;
    patients: {
        first_name: string;
        last_name: string;
    };
};

type Props = {
    visible: boolean;
    onClose: () => void;
    appointment: Appointment;
    onActionSuccess: () => void;
    // NEW: Function passed from DoctorDashboard to start the video call
    onJoinCall: (appointmentId: string, type: string) => void;
};

export default function DoctorAppointmentDetailsModal({
    visible,
    onClose,
    appointment,
    onActionSuccess,
    onJoinCall, // <-- Destructure the new prop
}: Props) {
    const [loading, setLoading] = useState(false);
    const [notes, setNotes] = useState("");
    const [showNotesInput, setShowNotesInput] = useState(false);

    const isVirtual = appointment.type.toLowerCase() === "virtual";
    const appointmentDate = new Date(appointment.scheduled_at);
    const isPast = appointmentDate < new Date();
    const isScheduled = appointment.status === "scheduled";

    // NEW: Handler to use the passed-in onJoinCall function
    const handleStartVirtualCall = () => {
        if (!isVirtual) {
            Alert.alert("Error", "This is not a virtual appointment.");
            return;
        }
        if (!isScheduled) {
            Alert.alert("Status Alert", "The appointment is not marked as scheduled.");
            return;
        }
        
        // This function navigates to the videoCall screen via the dashboard's router
        onJoinCall(appointment.id, appointment.type);
    };

    const handleCompleteAppointment = async () => {
        Alert.alert(
            "Complete Appointment",
            "Mark this appointment as completed?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Complete",
                    onPress: async () => {
                        setLoading(true);
                        try {
                            const { error } = await supabase
                                .from("appointments")
                                .update({ status: "completed" })
                                .eq("id", appointment.id);

                            if (error) throw error;

                            Alert.alert("Success", "Appointment marked as completed");
                            onActionSuccess();
                            onClose();
                        } catch (err: any) {
                            Alert.alert("Error", err.message || "Failed to update appointment");
                        } finally {
                            setLoading(false);
                        }
                    },
                },
            ]
        );
    };

    const handleCancelAppointment = async () => {
        Alert.alert(
            "Cancel Appointment",
            "Are you sure you want to cancel this appointment?",
            [
                { text: "No", style: "cancel" },
                {
                    text: "Yes, Cancel",
                    style: "destructive",
                    onPress: async () => {
                        setLoading(true);
                        try {
                            const { error } = await supabase
                                .from("appointments")
                                .update({ status: "cancelled" })
                                .eq("id", appointment.id);

                            if (error) throw error;

                            Alert.alert("Cancelled", "Appointment has been cancelled");
                            onActionSuccess();
                            onClose();
                        } catch (err: any) {
                            Alert.alert("Error", err.message || "Failed to cancel appointment");
                        } finally {
                            setLoading(false);
                        }
                    },
                },
            ]
        );
    };

    const handleSaveNotes = async () => {
        if (!notes.trim()) {
            Alert.alert("Error", "Please enter notes before saving");
            return;
        }

        setLoading(true);
        try {
            const { error } = await supabase
                .from("appointments")
                .update({ notes: notes })
                .eq("id", appointment.id);

            if (error) throw error;

            Alert.alert("Success", "Notes saved successfully");
            setShowNotesInput(false);
            setNotes("");
        } catch (err: any) {
            Alert.alert("Error", err.message || "Failed to save notes");
        } finally {
            setLoading(false);
        }
    };

    // The old handleJoinMeeting is no longer needed as we use handleStartVirtualCall which navigates directly to the video screen
    // const handleJoinMeeting = () => { ... }


    return (
        <Modal
            animationType="slide"
            transparent={true}
            visible={visible}
            onRequestClose={onClose}
        >
            <View style={styles.modalOverlay}>
                <View style={styles.modalContent}>
                    {/* Header */}
                    <View style={styles.modalHeader}>
                        <Text style={styles.modalTitle}>Appointment Details</Text>
                        <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                            <Ionicons name="close" size={24} color="#333" />
                        </TouchableOpacity>
                    </View>

                    <ScrollView style={styles.scrollView}>
                        {/* Patient Info */}
                        <View style={styles.section}>
                            <Text style={styles.sectionTitle}>Patient Information</Text>
                            <View style={styles.infoRow}>
                                <Ionicons name="person" size={20} color="#4f1fc0" />
                                <Text style={styles.infoText}>
                                    {appointment.patients.first_name} {appointment.patients.last_name}
                                </Text>
                            </View>
                        </View>

                        {/* Appointment Info */}
                        <View style={styles.section}>
                            <Text style={styles.sectionTitle}>Appointment Details</Text>
                            <View style={styles.infoRow}>
                                <Ionicons name="calendar" size={20} color="#4f1fc0" />
                                <Text style={styles.infoText}>
                                    {appointmentDate.toLocaleDateString([], {
                                        weekday: "long",
                                        year: "numeric",
                                        month: "long",
                                        day: "numeric",
                                    })}
                                </Text>
                            </View>
                            <View style={styles.infoRow}>
                                <Ionicons name="time" size={20} color="#4f1fc0" />
                                <Text style={styles.infoText}>
                                    {appointmentDate.toLocaleTimeString([], {
                                        hour: "2-digit",
                                        minute: "2-digit",
                                    })}
                                </Text>
                            </View>
                            <View style={styles.infoRow}>
                                <Ionicons
                                    name={isVirtual ? "videocam" : "location"}
                                    size={20}
                                    color="#4f1fc0"
                                />
                                <Text style={styles.infoText}>
                                    {isVirtual ? "Virtual Consultation" : "In-Person Visit"}
                                </Text>
                            </View>
                            <View style={styles.infoRow}>
                                <Ionicons name="information-circle" size={20} color="#4f1fc0" />
                                <Text style={[styles.infoText, styles.statusText]}>
                                    Status: {appointment.status.toUpperCase()}
                                </Text>
                            </View>
                        </View>

                        {/* AGORA VIRTUAL CALL BUTTON (Replaces old joinMeetingBtn) */}
                        {isVirtual && isScheduled && !isPast && (
                            <TouchableOpacity
                                style={styles.agoraJoinBtn} // NEW Style
                                onPress={handleStartVirtualCall} // NEW Handler
                                disabled={loading}
                            >
                                <Ionicons name="videocam" size={24} color="#fff" />
                                <Text style={styles.agoraJoinBtnText}>Start Virtual Call (Agora)</Text>
                            </TouchableOpacity>
                        )}
                        {/* Note: If you want to keep the old Linking logic as a fallback, 
                            you can uncomment the block below and rename the style to something generic. */}
                        {/* {appointment.type === "virtual" && appointment.meeting_url && (
                            <TouchableOpacity
                                style={styles.joinMeetingBtn}
                                onPress={handleJoinMeeting}
                            >
                                <Ionicons name="link" size={24} color="#fff" />
                                <Text style={styles.joinMeetingText}>Open External Link</Text>
                            </TouchableOpacity>
                        )} */}

                        {/* Notes Section */}
                        <View style={styles.section}>
                            <Text style={styles.sectionTitle}>Clinical Notes</Text>
                            {!showNotesInput ? (
                                <TouchableOpacity
                                    style={styles.addNotesBtn}
                                    onPress={() => setShowNotesInput(true)}
                                >
                                    <Ionicons name="add-circle-outline" size={20} color="#4f1fc0" />
                                    <Text style={styles.addNotesText}>Add Notes</Text>
                                </TouchableOpacity>
                            ) : (
                                <View>
                                    <TextInput
                                        style={styles.notesInput}
                                        placeholder="Enter clinical notes..."
                                        multiline
                                        numberOfLines={4}
                                        value={notes}
                                        onChangeText={setNotes}
                                        textAlignVertical="top"
                                    />
                                    <View style={styles.notesActions}>
                                        <TouchableOpacity
                                            style={styles.saveNotesBtn}
                                            onPress={handleSaveNotes}
                                            disabled={loading}
                                        >
                                            {loading ? (
                                                <ActivityIndicator color="#fff" size="small" />
                                            ) : (
                                                <Text style={styles.saveNotesBtnText}>Save Notes</Text>
                                            )}
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            style={styles.cancelNotesBtn}
                                            onPress={() => {
                                                setShowNotesInput(false);
                                                setNotes("");
                                            }}
                                        >
                                            <Text style={styles.cancelNotesBtnText}>Cancel</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            )}
                        </View>

                        {/* Action Buttons (Complete/Cancel) */}
                        {!isPast && !["cancelled", "completed"].includes(appointment.status) && (
                            <View style={styles.actionButtons}>
                                <TouchableOpacity
                                    style={styles.completeBtn}
                                    onPress={handleCompleteAppointment}
                                    disabled={loading}
                                >
                                    {loading ? (
                                        <ActivityIndicator color="#fff" size="small" />
                                    ) : (
                                        <>
                                            <Ionicons name="checkmark-circle" size={20} color="#fff" />
                                            <Text style={styles.completeBtnText}>Mark Complete</Text>
                                        </>
                                    )}
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={styles.cancelBtn}
                                    onPress={handleCancelAppointment}
                                    disabled={loading}
                                >
                                    <Ionicons name="close-circle" size={20} color="#fff" />
                                    <Text style={styles.cancelBtnText}>Cancel Appointment</Text>
                                </TouchableOpacity>
                            </View>
                        )}
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    modalOverlay: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.5)",
        justifyContent: "flex-end",
    },
    modalContent: {
        backgroundColor: "#fff",
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        maxHeight: "90%",
        paddingBottom: 20,
    },
    modalHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        padding: 20,
        borderBottomWidth: 1,
        borderBottomColor: "#e0e0e0",
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: "bold",
        color: "#333",
    },
    closeBtn: {
        padding: 5,
    },
    scrollView: {
        padding: 20,
    },
    section: {
        marginBottom: 20,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: "700",
        color: "#333",
        marginBottom: 12,
    },
    infoRow: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 10,
    },
    infoText: {
        fontSize: 15,
        color: "#555",
        marginLeft: 10,
        flex: 1,
    },
    statusText: {
        fontWeight: "600",
    },
    // NEW Style for the Agora Join Button
    agoraJoinBtn: { 
        backgroundColor: "#4f1fc0", // Using the primary color for emphasis
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        padding: 15,
        borderRadius: 10,
        marginBottom: 20,
        gap: 10,
    },
    agoraJoinBtnText: {
        color: "#fff",
        fontSize: 16,
        fontWeight: "bold",
    },
    // The previous joinMeetingBtn style is renamed for the new button
    // joinMeetingBtn: { ... } - Removed as it's replaced by agoraJoinBtn
    
    addNotesBtn: {
        flexDirection: "row",
        alignItems: "center",
        padding: 12,
        borderWidth: 1,
        borderColor: "#4f1fc0",
        borderRadius: 8,
        borderStyle: "dashed",
    },
    addNotesText: {
        color: "#4f1fc0",
        marginLeft: 8,
        fontSize: 15,
    },
    notesInput: {
        borderWidth: 1,
        borderColor: "#ddd",
        borderRadius: 8,
        padding: 12,
        fontSize: 15,
        minHeight: 100,
        marginBottom: 10,
    },
    notesActions: {
        flexDirection: "row",
        gap: 10,
    },
    saveNotesBtn: {
        flex: 1,
        backgroundColor: "#4f1fc0",
        padding: 12,
        borderRadius: 8,
        alignItems: "center",
    },
    saveNotesBtnText: {
        color: "#fff",
        fontWeight: "600",
    },
    cancelNotesBtn: {
        flex: 1,
        backgroundColor: "#e0e0e0",
        padding: 12,
        borderRadius: 8,
        alignItems: "center",
    },
    cancelNotesBtnText: {
        color: "#666",
        fontWeight: "600",
    },
    actionButtons: {
        gap: 12,
        marginTop: 10,
    },
    completeBtn: {
        backgroundColor: "#28a745",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        padding: 15,
        borderRadius: 10,
        gap: 8,
    },
    completeBtnText: {
        color: "#fff",
        fontSize: 16,
        fontWeight: "bold",
    },
    cancelBtn: {
        backgroundColor: "#dc3545",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        padding: 15,
        borderRadius: 10,
        gap: 8,
    },
    cancelBtnText: {
        color: "#fff",
        fontSize: 16,
        fontWeight: "bold",
    },
});