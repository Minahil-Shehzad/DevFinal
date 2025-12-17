FROM nginx:alpine

# Remove default nginx website
RUN rm -rf /usr/share/nginx/html/*

# Copy frontend static files
COPY public /usr/share/nginx/html
COPY views /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
