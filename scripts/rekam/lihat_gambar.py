"""Show a ROS image topic letterboxed in a bare full-screen window (for screen recording)."""
import sys
import cv2
import numpy as np
import rclpy
from cv_bridge import CvBridge
from rclpy.node import Node
from rclpy.qos import qos_profile_sensor_data
from sensor_msgs.msg import Image

topik, W, H = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])


class Lihat(Node):
    def __init__(self):
        super().__init__('lihat_gambar')
        self.br = CvBridge()
        self.kanvas = np.full((H, W, 3), 32, np.uint8)
        self.create_subscription(Image, topik, self.cb, qos_profile_sensor_data)
        # no toolbar/status bar, full screen (no window manager on the virtual display)
        cv2.namedWindow('v', cv2.WINDOW_NORMAL | cv2.WINDOW_GUI_NORMAL)
        cv2.resizeWindow('v', W, H)
        cv2.moveWindow('v', 0, 0)

    def cb(self, msg):
        img = self.br.imgmsg_to_cv2(msg, 'bgr8')
        h, w = img.shape[:2]
        k = min(W / w, H / h)
        nw, nh = int(w * k), int(h * k)
        self.kanvas[:] = 32
        x0, y0 = (W - nw) // 2, (H - nh) // 2
        self.kanvas[y0:y0 + nh, x0:x0 + nw] = cv2.resize(img, (nw, nh), interpolation=cv2.INTER_NEAREST)
        cv2.imshow('v', self.kanvas)
        cv2.waitKey(1)


rclpy.init()
n = Lihat()
cv2.imshow('v', n.kanvas); cv2.resizeWindow('v', W, H); cv2.waitKey(1)
rclpy.spin(n)
