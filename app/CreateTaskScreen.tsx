import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, NavigationProp } from "@react-navigation/native";
import { Task, TaskFormData, TaskFormErrors, RootStackParamList } from "./task";
import { database } from "./database";

const CreateTaskScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const [formData, setFormData] = useState<TaskFormData>({
    title: "",
    description: "",
  });
  const [errors, setErrors] = useState<TaskFormErrors>({});
  const [isSaving, setIsSaving] = useState(false);

  const validateForm = (): boolean => {
    const newErrors: TaskFormErrors = {};
    if (!formData.title.trim()) {
      newErrors.title = "Title is required";
    } else if (formData.title.trim().length < 3) {
      newErrors.title = "Title must be at least 3 characters";
    } else if (formData.title.trim().length > 100) {
      newErrors.title = "Title must be less than 100 characters";
    }
    if (formData.description.trim().length > 500) {
      newErrors.description = "Description must be less than 500 characters";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validateForm()) return;

    try {
      setIsSaving(true);
      const newTask: Task = {
        id: Date.now().toString(),
        title: formData.title.trim(),
        description: formData.description.trim(),
        completed: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const success = await database.createTask(newTask);
      if (success) {
        Alert.alert("Success", "Task created successfully!", [
          { text: "OK", onPress: () => navigation.navigate('Home') },
        ]);
      } else {
        Alert.alert("Error", "Failed to create task");
      }
    } catch (error) {
      console.error("Create task error:", error);
      Alert.alert("Error", "An error occurred while creating task");
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    if (formData.title.trim() || formData.description.trim()) {
      Alert.alert(
        "Discard Changes?",
        "You have unsaved changes. Are you sure you want to discard them?",
        [
          { text: "Keep Editing", style: "cancel" },
          { text: "Discard", style: "destructive", onPress: () => navigation.goBack() },
        ]
      );
    } else {
      navigation.goBack();
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleCancel} style={styles.headerButton}>
          <Ionicons name="close" size={28} color="#1f2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>New Task</Text>
        <TouchableOpacity
          onPress={handleSave}
          style={[styles.headerButton, isSaving && styles.headerButtonDisabled]}
          disabled={isSaving}
        >
          {isSaving ? (
            <ActivityIndicator size="small" color="#3b82f6" />
          ) : (
            <Text style={styles.saveButtonText}>Save</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Form */}
      <ScrollView style={styles.content} keyboardShouldPersistTaps="handled">
        {/* Title */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>
            Title <Text style={styles.required}>*</Text>
          </Text>
          <TextInput
            style={[styles.input, errors.title && styles.inputError]}
            placeholder="Enter task title"
            value={formData.title}
            onChangeText={(text) => {
              setFormData({ ...formData, title: text });
              if (errors.title) setErrors({ ...errors, title: undefined });
            }}
            maxLength={100}
            placeholderTextColor="#9ca3af"
          />
          {errors.title && (
            <View style={styles.errorContainer}>
              <Ionicons name="alert-circle" size={16} color="#ef4444" />
              <Text style={styles.errorText}>{errors.title}</Text>
            </View>
          )}
          <Text style={styles.characterCount}>{formData.title.length}/100</Text>
        </View>

        {/* Description */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>Description</Text>
          <TextInput
            style={[
              styles.input,
              styles.textArea,
              errors.description && styles.inputError,
            ]}
            placeholder="Enter task description (optional)"
            value={formData.description}
            onChangeText={(text) => {
              setFormData({ ...formData, description: text });
              if (errors.description)
                setErrors({ ...errors, description: undefined });
            }}
            multiline
            numberOfLines={6}
            textAlignVertical="top"
            maxLength={500}
            placeholderTextColor="#9ca3af"
          />
          {errors.description && (
            <View style={styles.errorContainer}>
              <Ionicons name="alert-circle" size={16} color="#ef4444" />
              <Text style={styles.errorText}>{errors.description}</Text>
            </View>
          )}
          <Text style={styles.characterCount}>
            {formData.description.length}/500
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f9fafb" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#ffffff",
    paddingTop: 60,
    paddingBottom: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
  },
  headerButton: { padding: 4, minWidth: 60 },
  headerButtonDisabled: { opacity: 0.5 },
  headerTitle: { fontSize: 20, fontWeight: "600", color: "#1f2937" },
  saveButtonText: { fontSize: 16, fontWeight: "600", color: "#3b82f6" },
  content: { flex: 1, paddingHorizontal: 20, paddingTop: 24 },
  formGroup: { marginBottom: 24 },
  label: { fontSize: 16, fontWeight: "600", color: "#1f2937", marginBottom: 8 },
  required: { color: "#ef4444" },
  input: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: "#1f2937",
  },
  inputError: { borderColor: "#ef4444" },
  textArea: { minHeight: 120, paddingTop: 14 },
  errorContainer: { flexDirection: "row", alignItems: "center", marginTop: 6, gap: 4 },
  errorText: { fontSize: 14, color: "#ef4444" },
  characterCount: { fontSize: 12, color: "#9ca3af", textAlign: "right", marginTop: 4 },
});

export default CreateTaskScreen;