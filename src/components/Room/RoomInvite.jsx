import React, { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../common/ToastContainer";
import Loader from "../common/Loader";
import { getBackendToken, roomApi } from "../../services/api";

const RoomInvite = () => {
  const { roomCode } = useParams();
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    let active = true;

    const resolveInvite = async () => {
      const normalizedCode = (roomCode || "").trim().toUpperCase();
      if (!/^[A-Z0-9]{6}$/.test(normalizedCode)) {
        toast.error("This invite link does not contain a valid room code.");
        navigate("/lobby", { replace: true });
        return;
      }

      try {
        const token = await getBackendToken(currentUser);
        if (!token) {
          navigate("/login", { replace: true });
          return;
        }

        let room;
        try {
          const joinedResponse = await roomApi.joinRoom(normalizedCode, token);
          room = joinedResponse.data || joinedResponse;
        } catch (joinError) {
          // The creator or an existing participant may open their own invite.
          // In that case the API correctly rejects a duplicate join, so resolve
          // the code against the rooms the signed-in user already belongs to.
          const roomsResponse = await roomApi.getRooms(token);
          const rooms = roomsResponse.data || roomsResponse;
          room = Array.isArray(rooms)
            ? rooms.find((candidate) => candidate.roomCode === normalizedCode)
            : null;

          if (!room) throw joinError;
        }

        if (!active) return;
        if (!room?.id) {
          throw new Error("The backend did not return a room ID for this invite.");
        }

        navigate(`/watch/${encodeURIComponent(room.id)}`, { replace: true });
      } catch (error) {
        if (!active) return;
        console.error("Resolve room invite error:", error);
        toast.error(error.message || "Could not open this room invite.");
        navigate("/lobby", { replace: true });
      }
    };

    resolveInvite();
    return () => {
      active = false;
    };
  }, [roomCode, currentUser, navigate, toast]);

  return <Loader />;
};

export default RoomInvite;
